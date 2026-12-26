<svelte:options runes={true} />

<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { tick } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-exclamation-point';
	import ScanTextIcon from '@lucide/svelte/icons/scan-text';
	import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
	import Trash2Icon from '@lucide/svelte/icons/trash';
	import ClipboardPasteIcon from '@lucide/svelte/icons/clipboard-paste';
	import CropIcon from '@lucide/svelte/icons/crop';
	import PanelsLeftRightIcon from '@lucide/svelte/icons/columns-3';
	import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
	import ZoomInIcon from '@lucide/svelte/icons/zoom-in';
	import ZoomOutIcon from '@lucide/svelte/icons/zoom-out';
	import XIcon from '@lucide/svelte/icons/x';
	import { ToggleGroup } from 'bits-ui';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import PocketHeader from './pocket-header.svelte';
	import ImportGuide from './import-guide.svelte';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import {
		SCREENSHOT_VARIANTS,
		findMissingImportedStats,
		mergeImportedStats,
		type ImportedStatValues,
		type ScreenshotImportResult,
		type ScreenshotVariant
	} from '#lib/calculator/importer.js';
	import { PERCENTLESS_STATS, STAT_KEYS, type StatKey, type UiStats } from '#lib/calculator/model.js';
	import { statNames } from '#lib/calculator/damage-view.js';
	import { cleanNumericText } from '#lib/calculator/workbench-impact.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import * as Table from '#lib/components/ui/table/index.js';

	type Props = {
		open: boolean;
		buildName: string;
		baseStats: UiStats;
		onApply: (nextStats: UiStats, notice: string) => void;
	};

	const SCREENSHOT_ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
	const SCREENSHOT_MAX_BYTES = 8 * 1024 * 1024;
	const statColumns = [0, 1] as const;
	const labels = statNames();

	let { open = $bindable(false), buildName, baseStats, onApply }: Props = $props();
	let file = $state<File | null>(null);
	let fileInput: HTMLInputElement | null = null;
	let previewUrl = $state('');
	let request = $state.raw<AbortController>();
	const loading = $derived(!!request);
	let previewOpen = $state(false);
	let zoomed = $state(false);
	let previewFailed = $state(false);
	let pendingFile = $state<File | null>(null);
	let discardOpen = $state(false);
	let readingClipboard = $state(false);
	let error = $state('');
	let result = $state.raw<ScreenshotImportResult | null>(null);
	let variant: ScreenshotVariant = $state('physical');
	let dragActive = $state(false);
	const reviewTableId = $props.id();
	let body: HTMLDivElement;
	let title = $state<HTMLHeadingElement | null>(null);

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
	const edited = $derived(SCREENSHOT_VARIANTS.some((choice) => Object.keys(edits[choice]).length));

	function validNumber(value: string) {
		const cleaned = cleanNumericText(value);
		return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned) && Number.isFinite(Number(cleaned))
			? cleaned
			: '';
	}

	function grouped(value: string) {
		const [whole, fraction] = value.split('.');
		const digits = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
		return fraction ? `${digits}.${fraction}` : digits;
	}

	function updateValue(key: StatKey, previous: string[], index: 0 | 1, value: string) {
		const original = (result?.variants?.[variant] ?? result?.stats)?.[key] ?? ['', ''];
		const next: [string, string] = index === 0 ? [value, previous[1]] : [previous[0], value];
		if (next[0] === original[0] && next[1] === original[1]) delete edits[variant][key];
		else edits[variant][key] = next;
	}

	function focusMissingValue() {
		const input = document.getElementById(reviewTableId)?.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
		input?.focus({ preventScroll: true });
		input?.scrollIntoView({ block: 'center' });
	}

	function moveReviewFocus(event: KeyboardEvent) {
		if (event.isComposing || !(event.currentTarget instanceof HTMLInputElement)) return;
		const sameColumn = event.key === 'ArrowUp' || event.key === 'ArrowDown';
		if (!sameColumn && event.key !== 'Enter') return;
		event.preventDefault();
		const field = event.currentTarget;
		const selector = sameColumn ? `input[data-column="${field.dataset.column}"]` : 'input';
		const inputs = Array.from(document.getElementById(reviewTableId)?.querySelectorAll<HTMLInputElement>(selector) ?? []);
		const backwards = event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey);
		const next = inputs[inputs.indexOf(field) + (backwards ? -1 : 1)];
		if (next) next.focus();
		else if (event.key === 'Enter' && !event.shiftKey) field.blur();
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
		previewFailed = false;
		previewOpen = false;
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
		dragActive = false;
		if (loading || previewOpen || discardOpen) return;
		selectFile(firstUsableScreenshotFile(event.dataTransfer?.files));
	}

	function handlePaste(event: ClipboardEvent) {
		if (!open || loading || previewOpen || discardOpen) return;
		const pastedFile = screenshotFileFromClipboard(event.clipboardData);
		if (!pastedFile) return;
		event.preventDefault();
		selectFile(pastedFile);
	}

	async function pasteImage() {
		if (readingClipboard) return;
		readingClipboard = true;
		try {
			const items = await navigator.clipboard.read();
			for (const item of items) {
				const type = item.types.find((type) => SCREENSHOT_ACCEPTED_TYPES.has(type));
				if (!type) continue;
				const blob = await item.getType(type);
				if (open && !file) selectFile(new File([blob], `Screenshot.${type.split('/')[1]}`, { type }));
				return;
			}
			if (open && !file) error = 'Copy a screenshot first, then paste it here.';
		} catch {
			if (open && !file) error = 'Clipboard access is unavailable. Use your paste shortcut or choose a screenshot.';
		} finally {
			readingClipboard = false;
		}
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
		if (!nextFile || loading) return;
		dragActive = false;
		if (fileInput) fileInput.value = '';
		if (!nextFile.size || !isAcceptedScreenshotFile(nextFile)) {
			error = 'Choose a PNG, JPEG, WebP or still GIF.';
			return;
		}
		if (nextFile.size > SCREENSHOT_MAX_BYTES) {
			error = 'Choose an image of 8 MB or less.';
			return;
		}

		replaceFile(nextFile);
	}

	function replaceFile(nextFile: File | null) {
		pendingFile = nextFile;
		if (edited) discardOpen = true;
		else confirmReplacement();
	}

	async function confirmReplacement() {
		resetImport();
		file = pendingFile;
		pendingFile = null;
		discardOpen = false;
		if (file) previewUrl = URL.createObjectURL(file);
		await tick();
		body?.scrollTo(0, 0);
		title?.focus({ preventScroll: true });
	}

	async function runImport() {
		if (!file || loading || previewFailed) return;
		const controller = new AbortController();
		request = controller;
		error = '';

		try {
			const formData = new FormData();
			formData.set('screenshot', file);
			const response = await fetch('/api/import-stats', {
				method: 'POST',
				body: formData,
				signal: controller.signal
			});
			const data = await response.json().catch(() => ({}));
			if (controller.signal.aborted) return;
			if (!response.ok) {
				if (data.message === 'OPENAI_API_KEY is not configured.') {
					throw new Error('Screenshot reading is unavailable on this server. Enter your base stats manually.');
				}
				throw new Error(typeof data.message === 'string' ? data.message : 'Check the image and try again.');
			}
			if (!data?.stats || !Array.isArray(data.warnings)) {
				throw new Error('No stats came back. Try reading the screenshot again.');
			}

			const importResult = data as ScreenshotImportResult;
			variant = importResult.variant === 'magical' ? 'magical' : 'physical';
			result = importResult;
			await tick();
			body?.scrollTo(0, 0);
			if (!previewOpen) title?.focus({ preventScroll: true });
		} catch (cause) {
			if (controller.signal.aborted) return;
			error = cause instanceof Error ? cause.message : 'Couldn’t read this image. Try again.';
		} finally {
			if (request === controller) request = undefined;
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
		return labels[key];
	}
</script>

<svelte:window onpaste={handlePaste} />

<Sheet.Root bind:open onOpenChange={(next) => { if (!next) dragActive = false; }}>
	<Sheet.Content
		side="right"
		class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
		onOpenAutoFocus={(event) => {
			event.preventDefault();
			title?.focus({ preventScroll: true });
		}}
		ondragenter={handleDragEnter}
		ondragover={handleDragOver}
		ondragleave={handleDragLeave}
		ondrop={handleDrop}
	>
		<PocketHeader bind:ref={title} title={result ? 'Review stats' : 'Import'} character="Jewel Star">
			{#if result}
				<span class="block truncate" title={buildName}>Base stats · {buildName}</span>
			{:else}
				Base stats from a screenshot.
			{/if}
		</PocketHeader>

		<div class="rule"></div>
		<div class={['import-body', { reviewing: !!result }]} bind:this={body}>
			<input
				{@attach fileInputAttachment}
				id="screenshot-import-file"
				type="file"
				accept="image/png,image/jpeg,image/webp,image/gif"
				disabled={loading}
				hidden
				onchange={handleFileChange}
			/>

			{#if file}
				<div class={['preview', { compact: !!result, reading: loading }]}>
					<Dialog.Root bind:open={previewOpen} onOpenChange={() => zoomed = false}>
						<Dialog.Trigger class="preview-trigger" aria-label="View screenshot" disabled={previewFailed}>
							{#if previewFailed}
								<CircleAlertIcon />
							{:else}
								<img src={previewUrl} alt="" onerror={() => {
									previewFailed = true;
									error = 'This image won’t open. Try a different screenshot.';
								}} />
								<span><ZoomInIcon class="size-4" /></span>
							{/if}
						</Dialog.Trigger>
						<Dialog.Content class="gap-3 p-3 sm:max-w-[min(94vw,80rem)]">
							<div class="flex items-center justify-between gap-3 pr-12 pl-2">
								<Dialog.Title>Screenshot</Dialog.Title>
								<Dialog.Description class="sr-only">{file.name}</Dialog.Description>
								<Button variant="secondary" size="icon" aria-label={zoomed ? 'Fit screenshot' : 'Zoom in'} onclick={() => zoomed = !zoomed}>
									{#if zoomed}<ZoomOutIcon />{:else}<ZoomInIcon />{/if}
								</Button>
							</div>
							<div class={['inspect', { zoomed }]}>
								<img src={previewUrl} alt={file.name} />
							</div>
						</Dialog.Content>
					</Dialog.Root>
					<div class="file-name">
						<strong title={file.name}>{file.name}</strong>
						<span>{#if result}{Math.round(result.confidence * 100)}% confidence{:else}{formatFileSize(file.size)}{/if}</span>
					</div>
					<Button variant="outline" size="sm" onclick={openFilePicker} disabled={loading} aria-label="Change screenshot">Change</Button>
				</div>
				{#if dragActive}
					<div class="drop-overlay">Drop to replace your screenshot</div>
				{/if}
			{:else}
				<div class={['drop-zone', { dragging: dragActive }]}>
					<ImportGuide dragging={dragActive} />
					<div class="upload-actions">
						<Button size="lg" aria-controls="screenshot-import-file" onclick={openFilePicker}>
							<ImagePlusIcon data-icon="inline-start" /> Choose screenshot
						</Button>
						{#if typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function'}
							<Button variant="outline" size="lg" aria-label="Paste image" disabled={readingClipboard} onclick={pasteImage}>
								{#if readingClipboard}<Spinner data-icon="inline-start" />{:else}<ClipboardPasteIcon data-icon="inline-start" />{/if}
								Paste
							</Button>
						{/if}
					</div>
					<span class="drop-label">{dragActive ? 'Release to add your screenshot' : 'Or drop an image here'}</span>
				</div>
				<p class="formats">PNG, JPEG, WebP or still GIF <span>·</span> 8 MB max</p>
			{/if}

			{#if result}
				<div class="variant-row">
					<ToggleGroup.Root
						type="single"
						aria-label="Damage type"
						bind:value={() => variant, (value) => {
							if (value === 'physical' || value === 'magical') variant = value;
						}}
						class="inline-flex gap-1"
					>
						{#each SCREENSHOT_VARIANTS as choice (choice)}
							<ToggleGroup.Item value={choice}>
								{variantName(choice)}
							</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
					<span>{variantName(result.variant)} suggested</span>
				</div>
			{/if}
			<div class="import-details">
				{#if error}
					<Alert.Root variant="destructive">
						<CircleAlertIcon />
						<Alert.Title>{file && !previewFailed ? 'Couldn’t read stats' : 'Couldn’t add this image'}</Alert.Title>
						<Alert.Description>{error}</Alert.Description>
					</Alert.Root>
				{/if}

				{#if result}
					{#if result.confidence < 0.65 || result.warnings.length}
						<Alert.Root>
							<CircleAlertIcon />
							<Alert.Title>{result.confidence < 0.65 ? 'Low confidence. Double-check each value.' : 'Check these values'}</Alert.Title>
							<Alert.Description>
								{#each result.warnings as warning, index (`${index}-${warning}`)}
									<p>{warning}</p>
								{/each}
							</Alert.Description>
						</Alert.Root>
					{/if}

					<div class="review-table" id={reviewTableId}>
						<Table.Root class="table-fixed">
							<Table.Caption class="sr-only">{variantName(variant)} stats from your screenshot</Table.Caption>
							<Table.Header>
								<Table.Row>
									<Table.Head scope="col" class="w-[38%] pl-3">Stat</Table.Head>
									<Table.Head scope="col" class="w-[34%] text-right">Flat</Table.Head>
									<Table.Head scope="col" class="w-[28%] text-right">Percent</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each rows as row (row.key)}
									<Table.Row>
										<Table.Head scope="row" class="pl-3 pr-1 whitespace-normal">{row.label}</Table.Head>
										{#each statColumns as index (index)}
											<Table.Cell class="p-1 text-right tabular-nums last:pr-2">
												{#if index === 1 && PERCENTLESS_STATS.has(row.key)}
													<span class="pr-2 text-muted-foreground">—</span>
												{:else}
													{const value = $derived(selectedStats[row.key]?.[index])}
													<div class="review-input">
														<Input
															inputmode="decimal"
															autocomplete="off"
															enterkeyhint={row.key === STAT_KEYS.at(-1) ? 'done' : 'next'}
															data-column={index}
															aria-label={`${row.label} ${index === 0 ? 'flat' : 'percent'}`}
															aria-invalid={!value}
															title={`Current base · ${baseStats[row.key][index] || '—'}${index === 1 ? '%' : ''}`}
															placeholder="Missing"
															class="px-1 text-right sm:px-2"
															value={row.values[index]}
															onfocus={(event) => event.currentTarget.select()}
															onkeydown={moveReviewFocus}
															oninput={(event) => updateValue(row.key, row.values, index, event.currentTarget.value)}
														/>
														{#if value}
															<span aria-hidden="true">{grouped(value)}{index === 1 ? '%' : ''}</span>
														{/if}
													</div>
												{/if}
											</Table.Cell>
										{/each}
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
				{:else}
					{#if !file}
						<section class="guide">
							<h3>What to capture</h3>
							<div>
								<PanelsLeftRightIcon />
								<p>Capture <strong>Detailed Stats</strong> and <strong>Additional Details</strong> side by side.</p>
							</div>
							<div>
								<CropIcon />
								<p>Keep all values and percentages visible. Crop out chat and personal details.</p>
							</div>
						</section>
					{/if}
					<div class="privacy" role="status">
						<ShieldCheckIcon />
						<p>{#if loading}OpenAI is reading your screenshot. You’ll review the results next.
							{:else}<strong>Read stats</strong> sends your image to OpenAI. Review the results before applying.
						{/if}</p>
					</div>
				{/if}
			</div>
		</div>

		{#if file}
			<Sheet.Footer class="shrink-0 gap-3 border-t px-[var(--sheet-pad)] py-4">
				{#if result && missingStats.length}
					<div role="status">
						<button type="button" class="review-hint" onclick={focusMissingValue}>
							<CircleAlertIcon class="size-4 shrink-0" />
							{missingStats.length === 1 ? 'Check the highlighted stat' : `Check ${missingStats.length} highlighted stats`}
						</button>
					</div>
				{/if}
				<div class="flex flex-wrap items-center justify-between gap-2">
					{#if loading}
						<Button variant="ghost" onclick={() => request?.abort()}>
							<XIcon data-icon="inline-start" /> Cancel
						</Button>
					{:else}
						<Button variant="ghost" onclick={() => replaceFile(null)}>
							<Trash2Icon data-icon="inline-start" /> Remove
						</Button>
					{/if}
					{#if result}
						<Button size="lg" onclick={applyImport} disabled={missingStats.length > 0}>
							<CheckIcon data-icon="inline-start" /> Apply to base
						</Button>
					{:else}
						<Button size="lg" onclick={runImport} disabled={loading || previewFailed}>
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

		<AlertDialog.Root bind:open={discardOpen} onOpenChange={(next) => { if (!next) pendingFile = null; }}>
			<AlertDialog.Content onCloseAutoFocus={(event) => {
				if (!result) {
					event.preventDefault();
					title?.focus({ preventScroll: true });
				}
			}}>
				<AlertDialog.Header>
					<AlertDialog.Title>Discard your corrections?</AlertDialog.Title>
					<AlertDialog.Description>
						{pendingFile ? 'Replacing' : 'Removing'} this screenshot clears your edits to both damage types. Your build stays unchanged.
					</AlertDialog.Description>
				</AlertDialog.Header>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>Keep editing</AlertDialog.Cancel>
					<AlertDialog.Action variant="destructive" onclick={confirmReplacement}>Discard edits</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</Sheet.Content>
</Sheet.Root>

<style>
	.rule { margin-inline: var(--sheet-pad); border-top: 2px solid var(--foreground); }
	.import-body {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1.25rem;
		min-height: 0;
		padding: 1rem var(--sheet-pad) 1.5rem;
		overflow: auto;
		overscroll-behavior: contain;
		scroll-padding-top: 3.2rem;
	}
	.import-body > * { flex-shrink: 0; }
	.import-details { display: flex; flex-direction: column; gap: 1.25rem; }
	.import-details > * { flex-shrink: 0; }
	@media (min-height: 35rem) {
		.import-body.reviewing { padding-bottom: 0; overflow: hidden; gap: 1rem; }
		.reviewing .import-details {
			flex: 1;
			overflow-y: auto;
			overscroll-behavior: contain;
			padding-bottom: .8rem;
			scroll-padding-top: 3rem;
		}
	}
	.drop-zone {
		display: flex;
		isolation: isolate;
		position: relative;
		flex-direction: column;
		align-items: center;
		padding: 2rem .75rem 1.25rem;
		border-radius: .875rem;
		border: 1px dashed color-mix(in srgb, var(--ring) 60%, var(--border));
		background: color-mix(in srgb, var(--pocket) 10%, var(--popover));
		transition: background-color .18s ease, border-color .18s ease;
	}
	.drop-zone::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: radial-gradient(color-mix(in srgb, var(--ring), transparent 67%) 1px, transparent 1.25px) 0 0 / 6px 6px;
		mask-image: radial-gradient(ellipse at 50% 25%, black, transparent 67%);
	}
	.drop-zone.dragging {
		background-color: color-mix(in srgb, var(--pocket) 24%, var(--popover));
		border-color: var(--ring);
	}
	.upload-actions { display: flex; justify-content: center; gap: .5rem; margin: 1.5rem 0 .75rem; }
	.upload-actions :global(button:first-child)::before { content: ''; position: absolute; inset: 0; border-radius: .875rem; }
	.upload-actions :global(button:first-child:active) { scale: none; translate: none; }
	.upload-actions :global(button:nth-child(2)) { position: relative; }
	.drop-label, .formats, .variant-row span { color: var(--muted-foreground); font-size: .8125rem; }
	.formats { text-align: center; margin-top: -.5rem; }
	.formats span { margin-inline: .22em; }
	.drop-overlay {
		display: grid;
		position: absolute;
		inset: .5rem;
		z-index: 1;
		place-items: center;
		background: color-mix(in srgb, var(--highlight), transparent 6%);
		border: 2px dashed var(--ring);
		border-radius: .75rem;
		pointer-events: none;
		font: 660 1.3rem/1.25 var(--font-display);
	}
	.guide { display: flex; flex-direction: column; gap: 1rem; margin-top: .5rem; }
	.guide h3 { font: 695 1.375rem/1.25 var(--font-display); letter-spacing: -.03em; }
	.guide > div, .privacy { display: flex; align-items: flex-start; gap: .8rem; line-height: 1.55; }
	.guide :global(svg), .privacy :global(svg) { flex: none; width: 1.2rem; height: 1.2rem; margin-top: .1rem; }
	.guide strong, .privacy strong { font-weight: 635; }
	.privacy {
		padding-top: 1.15rem;
		border-top: 1px solid var(--border);
		font-size: .8125rem;
		color: var(--muted-foreground);
	}
	.preview { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: .75rem; }
	.preview.compact { grid-template-columns: auto minmax(0, 1fr) auto; }
	.preview :global(.preview-trigger) {
		grid-column: 1 / -1;
		background: var(--muted);
		border: 1px solid var(--border);
		border-radius: .875rem;
		position: relative;
		overflow: hidden;
		cursor: zoom-in;
	}
	.preview :global(.preview-trigger:disabled) {
		min-height: 8rem;
		display: grid;
		place-items: center;
		cursor: default;
		color: var(--destructive);
	}
	.preview img { display: block; margin: auto; width: 100%; height: min(40dvh, 22rem); object-fit: contain; }
	.preview :global(.preview-trigger span) {
		position: absolute;
		bottom: .5rem;
		right: .5rem;
		border-radius: .5rem;
		background: var(--card);
		border: 1px solid var(--border);
		padding: .4rem;
		box-shadow: var(--control-shadow);
	}
	.preview :global(.preview-trigger:hover span) { background: var(--highlight); }
	.compact :global(.preview-trigger) { grid-column: 1; border-radius: .5rem; }
	.compact img { width: 3.8rem; height: 3rem; object-fit: cover; }
	.compact :global(.preview-trigger span) { bottom: 0; right: 0; border: 0; padding: .18rem; border-radius: .375rem 0 0; }
	.compact :global(.preview-trigger svg) { height: .85rem; width: .85rem; }
	@media (prefers-reduced-motion: no-preference) {
		.reading :global(.preview-trigger)::after {
			content: '';
			pointer-events: none;
			position: absolute;
			inset: 0 0 auto;
			height: 28%;
			background: linear-gradient(transparent, color-mix(in srgb, var(--pocket), transparent 66%));
			border-bottom: 2px solid var(--pocket);
			animation: scan 2.4s ease-in-out infinite;
		}
		@keyframes scan {
			0% { translate: 0 -100%; }
			80%, 100% { translate: 0 360%; }
		}
	}
	.inspect { max-height: calc(94dvh - 5rem); overflow: auto; overscroll-behavior: contain; }
	.inspect img { margin: auto; max-height: inherit; object-fit: contain; border-radius: .5rem; }
	.inspect.zoomed img { min-width: 175%; max-width: none; max-height: none; }
	.file-name { min-width: 0; display: grid; }
	.file-name strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 600; }
	.file-name span { font-size: .8125rem; color: var(--muted-foreground); }
	.variant-row { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; justify-content: space-between; }
	.variant-row :global(button) { border-radius: .5rem; padding: .45rem .75rem; color: var(--muted-foreground); font-weight: 590; transition: color .16s, background .16s; }
	.variant-row :global(button:hover) { background: var(--muted); color: var(--foreground); }
	.variant-row :global(button[aria-checked="true"]) { color: var(--primary-foreground); background: var(--primary); }
	.review-table { border-bottom: 1px solid var(--border); }
	.review-table :global([data-slot=table-container]) { overflow: visible; }
	.review-table :global(thead) { position: sticky; z-index: 1; top: 0; background: var(--muted); box-shadow: inset 0 2px var(--foreground), inset 0 -1px var(--border); }
	.review-table :global(th) { font-weight: 585; height: 2.75rem; }
	.review-table :global(th:last-child) { padding-right: 1rem; }
	.review-input { position: relative; font: 540 .875rem var(--font-mono); letter-spacing: -.045em; }
	.review-input span { position: absolute; inset: 50% .5rem auto .25rem; transform: translateY(-50%); pointer-events: none; overflow: hidden; text-overflow: ellipsis; }
	.review-input:focus-within span { display: none; }
	.review-input :global(input) { font: inherit; letter-spacing: inherit; border-radius: .375rem; }
	.review-input :global(input[aria-invalid='false']:not(:focus)) { border-color: transparent; background: transparent; color: transparent; }
	.review-table :global(input[aria-invalid='true']) { background: color-mix(in srgb, var(--destructive) 6%, var(--card)); }
	.review-table :global(input[aria-invalid='true']::placeholder) { color: var(--destructive); font: 530 .8125rem var(--font-sans); }
	.review-table :global(tr:focus-within) { background: var(--highlight); box-shadow: inset 3px 0 var(--ring); }
	.review-hint { display: inline-flex; align-items: center; gap: .4rem; color: var(--destructive); font-weight: 550; text-decoration: underline; text-underline-offset: .2rem; }
	@media (pointer: coarse) {
		.review-table :global(input:focus) { font-size: 1rem; }
	}
	@container sheet (width < 28rem) {
		.review-table :global(th) { font-size: .8125rem; padding-inline: .4rem; }
		.review-table :global(th:nth-child(2)) { padding-right: .75rem; }
	}
	@container sheet (width < 24rem) {
		.upload-actions :global(button) { padding-inline: .65rem; gap: .3rem; }
		.variant-row span { font-size: .75rem; }
		.variant-row :global(button) { font-size: .8125rem; padding-inline: .6rem; }
		.review-input { font-size: .8125rem; }
		.review-input span { inset-inline: 0 .25rem; }
		.review-table :global(th:first-child) { width: 42%; }
		.review-table :global(th:nth-child(2)) { padding-right: .5rem; }
		.review-table :global(th:last-child) { width: 24%; padding-right: .75rem; }
		.compact .file-name span { font-size: .75rem; }
	}
</style>
