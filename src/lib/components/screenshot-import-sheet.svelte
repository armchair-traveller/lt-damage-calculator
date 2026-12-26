<svelte:options runes={true} />

<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import ScanTextIcon from '@lucide/svelte/icons/scan-text';
	import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import FileImageIcon from '@lucide/svelte/icons/file-image';
	import { ToggleGroup } from 'bits-ui';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import {
		SCREENSHOT_VARIANTS,
		findMissingImportedStats,
		mergeImportedStats,
		type ImportedStatValues,
		type ScreenshotImportResult,
		type ScreenshotVariant
	} from '$lib/calculator/importer.js';
	import { PERCENTLESS_STATS, STAT_KEYS, STAT_LABELS, type StatKey, type UiStats } from '$lib/calculator/model.js';
	import { cleanNumericText } from '$lib/calculator/workbench-impact.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Sheet from '$lib/components/ui/sheet/index.js';
	import * as Table from '$lib/components/ui/table/index.js';

	type Props = {
		open: boolean;
		baseStats: UiStats;
		onApply: (nextStats: UiStats, notice: string) => void;
	};

	const SCREENSHOT_ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
	const SCREENSHOT_MAX_BYTES = 8 * 1024 * 1024;
	const statColumns = [0, 1] as const;

	let { open = $bindable(false), baseStats, onApply }: Props = $props();
	let file: File | null = $state<File | null>(null);
	let fileInput: HTMLInputElement | null = null;
	let previewUrl = $state('');
	let loading = $state(false);
	let error = $state('');
	let result = $state.raw<ScreenshotImportResult | null>(null);
	let variant: ScreenshotVariant = $state('physical');
	let dragActive = $state(false);
	const reviewTableId = $props.id();

	// Keep corrections separate so switching damage types preserves the player's edits.
	let edits = $state<Record<ScreenshotVariant, ImportedStatValues>>({ physical: {}, magical: {} });
	const rows = $derived.by(() => {
		if (!result) return [];
		const source = result.variants?.[variant] ?? result.stats;
		return STAT_KEYS.map((key) => ({
			key,
			label: statLabel(key, variant),
			values: edits[variant][key] ?? source[key] ?? ['', '']
		}));
	});
	const selectedStats = $derived.by(() => {
		const stats: ImportedStatValues = {};
		for (const row of rows) {
			stats[row.key] = [validNumber(row.values[0]), validNumber(row.values[1])];
		}
		return stats;
	});
	const missingStats = $derived(findMissingImportedStats(selectedStats));

	function validNumber(value: string) {
		const cleaned = cleanNumericText(value);
		return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned) && Number.isFinite(Number(cleaned))
			? cleaned
			: '';
	}

	function updateValue(key: StatKey, previous: string[], index: 0 | 1, value: string) {
		edits[variant][key] = index === 0 ? [value, previous[1]] : [previous[0], value];
	}

	function focusMissingValue() {
		const input = document.getElementById(reviewTableId)?.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
		input?.focus({ preventScroll: true });
		input?.scrollIntoView({ block: 'center' });
	}

	function moveReviewFocus(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		const inputs = document.getElementById(reviewTableId)?.querySelectorAll('input');
		if (!inputs || !(event.currentTarget instanceof HTMLInputElement)) return;
		event.preventDefault();
		const current = Array.from(inputs).indexOf(event.currentTarget);
		inputs[current + (event.shiftKey ? -1 : 1)]?.focus();
	}

	const fileInputAttachment: Attachment<HTMLInputElement> = (node) => {
		fileInput = node;
		return () => {
			if (fileInput === node) fileInput = null;
		};
	};

	$effect(() => {
		const objectUrl = previewUrl;
		return () => {
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	});

	function resetImport() {
		file = null;
		previewUrl = '';
		error = '';
		edits = { physical: {}, magical: {} };
		result = null;
		variant = 'physical';
		dragActive = false;
		if (fileInput) fileInput.value = '';
	}

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		selectFile(input.files?.[0] ?? null);
	}

	function openFilePicker() {
		if (loading) return;
		fileInput?.click();
	}

	function handleDragEnter(event: DragEvent) {
		if (!hasDraggedFiles(event.dataTransfer)) return;
		event.preventDefault();
		dragActive = !loading;
	}

	function handleDragOver(event: DragEvent) {
		if (!hasDraggedFiles(event.dataTransfer)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = loading ? 'none' : 'copy';
		dragActive = !loading;
	}

	function handleDragLeave(event: DragEvent) {
		const nextTarget = event.relatedTarget;
		if (nextTarget instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
			return;
		}
		dragActive = false;
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		if (loading) return;
		dragActive = false;
		selectFile(firstUsableScreenshotFile(event.dataTransfer?.files));
	}

	function handlePaste(event: ClipboardEvent) {
		if (!open || loading) return;
		const pastedFile = screenshotFileFromClipboard(event.clipboardData);
		if (!pastedFile) return;
		event.preventDefault();
		selectFile(pastedFile);
	}

	function hasDraggedFiles(dataTransfer: DataTransfer | null) {
		return Boolean(dataTransfer?.types.includes('Files'));
	}

	function screenshotFileFromClipboard(dataTransfer: DataTransfer | null) {
		const pastedFile = firstUsableScreenshotFile(dataTransfer?.files);
		if (pastedFile) return pastedFile;
		const itemFiles = Array.from(dataTransfer?.items ?? [])
			.filter((item) => item.kind === 'file')
			.map((item) => item.getAsFile())
			.filter((item): item is File => Boolean(item));
		return firstUsableScreenshotFile(itemFiles);
	}

	function firstUsableScreenshotFile(files: FileList | File[] | null | undefined) {
		const fileList = Array.from(files ?? []);
		return (
			fileList.find((item) => isAcceptedScreenshotFile(item) && item.size <= SCREENSHOT_MAX_BYTES) ??
			fileList[0] ??
			null
		);
	}

	function selectFile(nextFile: File | null) {
		if (!nextFile) return;
		dragActive = false;
		if (fileInput) fileInput.value = '';
		if (!isAcceptedScreenshotFile(nextFile)) {
			error = 'Choose a PNG, JPEG, WebP or still GIF.';
			return;
		}
		if (nextFile.size > SCREENSHOT_MAX_BYTES) {
			error = 'Choose an image of 8 MB or less.';
			return;
		}

		resetImport();
		file = nextFile;
		previewUrl = URL.createObjectURL(nextFile);
	}

	async function runImport() {
		if (!file || loading) return;
		loading = true;
		error = '';

		try {
			const formData = new FormData();
			formData.set('screenshot', file);
			const response = await fetch('/api/import-stats', {
				method: 'POST',
				body: formData
			});
			const body = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(typeof body.message === 'string' ? body.message : 'Screenshot import failed.');
			}
			if (!body?.stats || !Array.isArray(body.warnings)) {
				throw new Error('No stats came back. Try reading the screenshot again.');
			}

			const importResult = body as ScreenshotImportResult;
			variant = importResult.variant === 'magical' ? 'magical' : 'physical';
			result = importResult;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Couldn’t read this image. Try again.';
		} finally {
			loading = false;
		}
	}

	function applyImport() {
		if (!result || missingStats.length) return;
		const appliedVariant = variant;
		const nextStats = mergeImportedStats(baseStats, selectedStats);
		resetImport();
		open = false;
		onApply(nextStats, `${variantName(appliedVariant)} stats imported.`);
	}

	function isAcceptedScreenshotFile(file: File) {
		if (SCREENSHOT_ACCEPTED_TYPES.has(file.type)) return true;
		const extension = file.name.split('.').pop()?.toLowerCase();
		return (
			extension === 'png' ||
			extension === 'jpg' ||
			extension === 'jpeg' ||
			extension === 'webp' ||
			extension === 'gif'
		);
	}

	function formatFileSize(size: number) {
		if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
		return `${(size / (1024 * 1024)).toFixed(1)} MB`;
	}

	function variantName(nextVariant: ScreenshotVariant) {
		return nextVariant === 'magical' ? 'Magical' : 'Physical';
	}

	function statLabel(key: StatKey, nextVariant: ScreenshotVariant) {
		if (key === 'strength') return nextVariant === 'magical' ? 'Intelligence' : 'Strength';
		if (key === 'attack') return nextVariant === 'magical' ? 'Intensity' : 'Attack';
		return STAT_LABELS[key];
	}
</script>

<svelte:window onpaste={handlePaste} />

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
		<Sheet.Header class="shrink-0 border-b pr-14 max-sm:p-4 max-sm:pr-14">
			<Sheet.Title>{result ? 'Review stats' : 'Import stats'}</Sheet.Title>
			<Sheet.Description>
				{#if result}
					Check each value before replacing your base stats. Changes A and B stay the same.
				{:else}
					Include <strong>Detailed Stats</strong> and <strong>Additional Details</strong> in one screenshot.
				{/if}
			</Sheet.Description>
		</Sheet.Header>

		<div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
			<input
				{@attach fileInputAttachment}
				id="screenshot-import-file"
				type="file"
				accept="image/png,image/jpeg,image/webp,image/gif"
				disabled={loading}
				hidden
				onchange={handleFileChange}
			/>

			<button
				type="button"
				class="drop-zone"
				class:preview={!!previewUrl}
				class:dragging={dragActive}
				aria-controls="screenshot-import-file"
				aria-label={file ? 'Change screenshot' : 'Choose screenshot'}
				disabled={loading}
				onclick={openFilePicker}
				ondragenter={handleDragEnter}
				ondragover={handleDragOver}
				ondragleave={handleDragLeave}
				ondrop={handleDrop}
			>
				{#if file && previewUrl}
					<img
						src={previewUrl}
						alt={file.name}
						class="max-h-60 w-full object-contain"
					/>
					<span class="flex w-full min-w-0 items-center gap-2 border-t bg-card p-3 text-sm">
						<FileImageIcon class="size-4 shrink-0 text-muted-foreground" />
						<span class="truncate font-medium">{file.name}</span>
						<span class="shrink-0 text-muted-foreground">{formatFileSize(file.size)}</span>
						<span class="ml-auto font-medium text-primary">{loading ? 'Reading…' : 'Change'}</span>
					</span>
				{:else}
					<span class="upload-icon"><ImagePlusIcon /></span>
					<span class="upload-title">
						{dragActive ? 'Drop your screenshot here' : 'Choose a screenshot'}
					</span>
					<span class="text-sm text-muted-foreground">You can also drag or paste an image here</span>
					<span class="mt-4 text-xs text-muted-foreground">PNG, JPEG, WebP or still GIF · 8 MB max</span>
				{/if}
			</button>

			{#if error}
				<Alert.Root variant="destructive">
					<CircleAlertIcon />
					<Alert.Title>Screenshot import failed</Alert.Title>
					<Alert.Description>{error}</Alert.Description>
				</Alert.Root>
			{/if}

			{#if result}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<ToggleGroup.Root
						type="single"
						aria-label="Damage type"
						bind:value={() => variant, (value) => {
							if (value === 'physical' || value === 'magical') variant = value;
						}}
						class="inline-flex flex-wrap gap-1"
					>
						{#each SCREENSHOT_VARIANTS as choice (choice)}
							<ToggleGroup.Item
								value={choice}
								class="rounded-lg px-3 py-2 font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-ring aria-checked:bg-primary aria-checked:text-primary-foreground"
							>
								{variantName(choice)}
							</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
					<div class="flex flex-wrap items-center gap-2">
						<Badge variant="secondary">{variantName(result.variant)} suggested</Badge>
						<Badge variant="outline">{Math.round(result.confidence * 100)}% confidence</Badge>
					</div>
				</div>
				{#if result.confidence < 0.65 || result.warnings.length}
					<Alert.Root>
						<CircleAlertIcon />
						<Alert.Title>{result.confidence < 0.65 ? 'Low confidence. Double-check all values.' : 'Check these values'}</Alert.Title>
						<Alert.Description>
							{#each result.warnings as warning, index (`${index}-${warning}`)}
								<p>{warning}</p>
							{/each}
						</Alert.Description>
					</Alert.Root>
				{/if}

				<div class="review-table shrink-0" id={reviewTableId}>
					<Table.Root class="table-fixed">
						<Table.Caption class="sr-only">{variantName(variant)} stats from your screenshot</Table.Caption>
						<Table.Header>
							<Table.Row>
								<Table.Head scope="col" class="w-[38%] pl-3">Stat</Table.Head>
								<Table.Head scope="col" class="w-[34%] text-right">Flat</Table.Head>
								<Table.Head scope="col" class="w-[28%] text-right">%</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each rows as row (row.key)}
								<Table.Row class="has-[[aria-invalid=true]]:bg-destructive/10">
									<Table.Head scope="row" class="pl-3 pr-1 whitespace-normal">{row.label}</Table.Head>
									{#each statColumns as index (index)}
										<Table.Cell class="p-1 text-right tabular-nums last:pr-2">
											{#if index === 1 && PERCENTLESS_STATS.has(row.key)}
												<span class="pr-2 text-muted-foreground">—</span>
											{:else}
												<Input
													inputmode="decimal"
													aria-label={`${row.label} ${index === 0 ? 'flat' : 'percent'}`}
													aria-invalid={!selectedStats[row.key]?.[index]}
													placeholder="Missing"
													class="px-1 text-right sm:px-2"
													value={row.values[index]}
													onfocus={(event) => event.currentTarget.select()}
													onkeydown={moveReviewFocus}
													oninput={(event) => updateValue(row.key, row.values, index, event.currentTarget.value)}
												/>
											{/if}
										</Table.Cell>
									{/each}
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</div>
			{:else}
				<p class="leading-relaxed text-muted-foreground">
					{#if file}
						<strong>Read stats</strong> sends your image to OpenAI. You can review and edit the numbers before applying them.
					{:else}
						Keep every value and percentage visible. Crop out chat and personal details before uploading.
					{/if}
				</p>
			{/if}
		</div>

		{#if file}
			<Sheet.Footer class="shrink-0 gap-3 border-t p-4 sm:px-6">
				{#if result && missingStats.length}
					<div role="status">
						<button type="button" class="review-hint" onclick={focusMissingValue}>
							<CircleAlertIcon class="size-4 shrink-0" />
							{missingStats.length === 1 ? 'Check the highlighted stat' : `Check ${missingStats.length} highlighted stats`}
						</button>
					</div>
				{/if}
				<div class="flex flex-wrap items-center justify-between gap-2">
					<Button variant="ghost" onclick={resetImport} disabled={loading}>
						<Trash2Icon data-icon="inline-start" />
						Remove
					</Button>
					{#if result}
						<Button onclick={applyImport} disabled={missingStats.length > 0}>
							<CheckIcon data-icon="inline-start" />
							Apply to base
						</Button>
					{:else}
						<Button onclick={runImport} disabled={loading}>
							{#if loading}
								<Spinner data-icon="inline-start" /> Reading stats…
							{:else}
								<ScanTextIcon data-icon="inline-start" /> Read stats
							{/if}
						</Button>
					{/if}
				</div>
			</Sheet.Footer>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<style>
	.drop-zone {
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 0.25rem;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		padding: 2.5rem 0.75rem 2rem;
		border: 1.5px dashed color-mix(in srgb, var(--primary) 25%, var(--border));
		border-radius: 0.875rem;
		background: color-mix(in srgb, var(--pocket) 7%, var(--popover));
		cursor: pointer;
		transition: background-color 150ms, border-color 150ms;
	}
	.upload-title {
		font: 690 1.375rem/1.25 var(--font-display);
		letter-spacing: -.025em;
	}
	.preview {
		padding: 0;
		gap: 0;
		border: 1px solid var(--border);
	}
	.drop-zone:enabled:is(:hover, .dragging) {
		border-color: var(--ring);
		background-color: color-mix(in srgb, var(--pocket) 15%, var(--popover));
	}
	.drop-zone:focus-visible {
		outline: 3px solid var(--ring);
		outline-offset: 3px;
	}
	.drop-zone:disabled {
		cursor: wait;
	}
	.upload-icon {
		display: grid;
		place-items: center;
		width: 3.5rem;
		aspect-ratio: 1;
		margin-bottom: 0.8rem;
		border-radius: .875rem;
		background: var(--pocket);
		color: var(--pocket-ink);
		transform: rotate(-6deg);
		transition: transform 180ms;
	}
	.drop-zone:enabled:is(:hover, .dragging) .upload-icon {
		transform: rotate(0deg) translateY(-2px);
	}
	.review-table {
		border-top: 2px solid var(--foreground);
		border-bottom: 1px solid var(--border);
	}
	.review-table :global(thead) {
		background: var(--muted);
	}
	.review-table :global(th) {
		font-weight: 600;
	}
	.review-table :global(input) {
		font-family: var(--font-mono);
		font-weight: 550;
		letter-spacing: -.045em;
		border-radius: .375rem;
	}
	.review-table :global(input[aria-invalid='false']:not(:focus)) {
		border-color: transparent;
		background: transparent;
	}
	.review-table :global(tr:focus-within) {
		background: var(--highlight);
		box-shadow: inset 3px 0 var(--ring);
	}
	.review-hint {
		display: inline-flex;
		align-items: center;
		gap: .4rem;
		color: var(--destructive);
		font-weight: 550;
		text-decoration: underline;
		text-underline-offset: .2rem;
	}
</style>
