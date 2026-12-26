<svelte:options runes={true} />

<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import ClassPortrait from '#lib/components/class-portrait.svelte';
	import PocketHeader from '#lib/components/pocket-header.svelte';
	import { getClassArt } from '#lib/calculator/class-art.js';
	import mascot from '#lib/assets/mascot.png';
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import { DropdownMenu as Menu } from 'bits-ui';
	import PocketMenu from '#lib/components/pocket-menu.svelte';
	import { MAX_LOCAL_BUILD_NAME_LENGTH } from '#lib/calculator/local-build-library.js';
	import { LIVE_BUILD_TTL_DAYS } from '#lib/live-builds/contracts.js';
	import AlertCircleIcon from '@lucide/svelte/icons/circle-exclamation-point';
	import ArchiveIcon from '@lucide/svelte/icons/archive';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CloudIcon from '@lucide/svelte/icons/cloud';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import FileKeyIcon from '@lucide/svelte/icons/file-key';
	import FileTextIcon from '@lucide/svelte/icons/file-text';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import GitForkIcon from '@lucide/svelte/icons/git-fork';
	import GlobeIcon from '@lucide/svelte/icons/globe';
	import LaptopIcon from '@lucide/svelte/icons/laptop';
	import LinkIcon from '@lucide/svelte/icons/link';
	import LinkOffIcon from '@lucide/svelte/icons/link-2-off';
	import LockIcon from '@lucide/svelte/icons/lock-keyhole';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PinIcon from '@lucide/svelte/icons/pin';
	import PinOffIcon from '@lucide/svelte/icons/pin-off';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import SearchIcon from '@lucide/svelte/icons/search';
	import Share2Icon from '@lucide/svelte/icons/share-2';
	import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
	import Trash2Icon from '@lucide/svelte/icons/trash';
	import UploadIcon from '@lucide/svelte/icons/upload';
	import XIcon from '@lucide/svelte/icons/x';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type {
		Awaitable,
		BuildsSharingAction,
		BuildsSharingMode,
		BuildsSharingSheetProps,
		BuildsSharingStatus,
		BuildsSharingStatusKind,
		BuildsSharingTab,
		BuildSummary,
		LiveShareSummary,
		RecoveredLiveShareSummary
	} from './builds-sharing.js';

	type LinkTarget = 'snapshot' | 'view' | 'edit';
	type CopyTarget = LinkTarget | 'recovery';
	type Confirmation =
		| { kind: 'delete-build' | 'reset-build'; build: BuildSummary }
		| { kind: 'pin' | 'unpin' | 'rotate' | 'stop'; share: LiveShareSummary };

	let {
		open = $bindable(false),
		recoveryDialogOpen = $bindable(false),
		activeTab = $bindable<BuildsSharingTab>('drafts'),
		builds = [],
		activeBuildId = null,
		buildName,
		backupNotice,
		backupError,
		onClearBackup,
		mode = 'device',
		liveShare = null,
		snapshotUrl = null,
		recoveryPhrase = null,
		recoveredLiveShares = [],
		recoveredLiveSharesStatus = 'idle',
		recoveredLiveSharesError = null,
		status = null,
		pendingAction = null,
		error = null,
		onSelectBuild,
		onCreateBuild,
		onRenameBuild,
		onDuplicateBuild,
		onDeleteBuild,
		onResetBuild,
		onCreateSnapshot,
		onCreateLiveShare,
		onPinLiveShare,
		onRotateEditLink,
		onStopLiveShare,
		onExportCurrent,
		onExportLibrary,
		onImportBackup,
		onRefreshRecoveredLiveShares,
		onAttachRecoveredLiveShare,
		onRevealRecoveryPhrase,
		onRestoreIdentity,
		onAcknowledgeRecoveryPhrase,
		onForkToDrafts,
		onOpenDrafts,
		onRetry
	}: BuildsSharingSheetProps = $props();

	const componentId = $props.id();
	const dateFormatter = new Intl.DateTimeFormat('en-US', {
		dateStyle: 'medium',
		timeStyle: 'short'
	});

	let editor = $state.raw<{ build?: BuildSummary } | null>(null);
	let nameValue = $state('');
	let feedback = $state('');
	let feedbackTimer: ReturnType<typeof setTimeout> | undefined;
	let draftQuery = $state('');
	let draftSearch = $state<HTMLInputElement | null>(null);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	let snapshotVersion = $state<string | null>(null);
	let restorePhrase = $state('');
	let restoreAttempted = $state(false);
	let localPendingAction: BuildsSharingAction | null = $state(null);
	let localError: string | null = $state(null);
	let copyAttempt = 0;
	let copyResult = $state.raw<{ target: CopyTarget; value: string; copied: boolean } | null>(null);
	let confirmation: Confirmation | null = $state(null);
	let confirmationOpen = $state(false);
	let confirmedShareAction: Confirmation['kind'] | null = null;
	let attachingRecoveredSlug: string | null = $state(null);

	const currentAction = $derived(pendingAction ?? localPendingAction);
	const currentBuild = $derived(builds.find((build) => build.id === activeBuildId));
	// The sheet can reopen on the same draft after the player or a live editor changed it.
	const buildVersion = $derived(JSON.stringify([
		mode, activeBuildId, currentBuild?.name, currentBuild?.updatedAt, liveShare?.revision
	]));
	const currentSnapshotUrl = $derived(
		mode === 'snapshot-view' || snapshotVersion === null || snapshotVersion === buildVersion ? snapshotUrl : null
	);
	const activeShare = $derived(
		liveShare?.state === 'stopped' || liveShare?.state === 'expired' ? null : liveShare
	);
	const copiedTarget = $derived(copyResult?.copied ? copyResult.target : null);
	const visibleBuilds = $derived.by(() => {
		const words = draftQuery.trim().toLowerCase().split(/\s+/);
		return builds
			.filter(build => {
				const haystack = [build.name, build.classPreset, build.target].join(' ').toLowerCase();
				return words.every(word => haystack.includes(word));
			})
			.sort((a, b) => Number(b.id === activeBuildId) - Number(a.id === activeBuildId)
				|| b.updatedAt.localeCompare(a.updatedAt));
	});
	onDestroy(() => {
		clearTimeout(copyTimer);
		clearTimeout(feedbackTimer);
	});

	const recoveryWords = $derived.by(() => {
		if (!recoveryPhrase) return [];
		return (typeof recoveryPhrase === 'string' ? recoveryPhrase.split(/\s+/) : recoveryPhrase)
			.map((word) => word.trim())
			.filter(Boolean);
	});
	const restoreWordCount = $derived(
		restorePhrase
			.trim()
			.split(/\s+/)
			.filter(Boolean).length
	);
	const restoreInvalid = $derived(restoreAttempted && restoreWordCount !== 24);
	const effectiveStatus = $derived(status ?? defaultStatus(mode));
	const notice = $derived(feedback || backupNotice);
	const statusError = $derived(backupError ?? error ?? localError);
	const confirmationCopy = $derived.by(() => getConfirmationCopy(confirmation));

	function defaultStatus(currentMode: BuildsSharingMode): BuildsSharingStatus {
		if (currentMode === 'snapshot-view') {
			return { kind: 'read-only' as const, label: 'Read-only snapshot' };
		}
		if (currentMode === 'live-view') {
			return { kind: 'read-only' as const, label: 'Read-only live build' };
		}
		if (currentMode === 'live-edit') {
			return { kind: 'synced' as const, label: 'Live build up to date' };
		}
		return { kind: 'saved' as const, label: 'Saved on this device' };
	}

	function statusLabel(kind: BuildsSharingStatusKind) {
		const labels: Record<BuildsSharingStatusKind, string> = {
			saved: 'Saved on this device',
			creating: 'Creating live link',
			syncing: 'Syncing',
			synced: 'Live build up to date',
			offline: 'Offline · saved on this device',
			'read-only': 'Read-only',
			error: "Couldn't sync"
		};
		return labels[kind];
	}

	function isWorking(action: BuildsSharingAction) {
		return currentAction === action;
	}

	function isAnyActionWorking() {
		return currentAction !== null;
	}

	async function runAction<T>(
		action: BuildsSharingAction,
		callback: (() => Awaitable<T>) | undefined
	): Promise<T | undefined> {
		if (!callback || isAnyActionWorking()) return undefined;
		onClearBackup?.();
		localError = null;
		localPendingAction = action;
		try {
			return await callback();
		} catch (actionError) {
			localError =
				actionError instanceof Error ? actionError.message : 'That action could not be completed.';
			return undefined;
		} finally {
			localPendingAction = null;
		}
	}

	function showFeedback(message: string) {
		clearTimeout(feedbackTimer);
		feedback = message;
		feedbackTimer = setTimeout(() => (feedback = ''), 2200);
	}

	async function beginEdit(build?: BuildSummary) {
		editor = { build };
		nameValue = build?.name ?? '';
		await tick();
		const input = document.getElementById(`${componentId}-draft-name`);
		if (input instanceof HTMLInputElement) input.select();
	}

	async function finishEdit() {
		const build = editor?.build;
		editor = null;
		nameValue = '';
		await tick();
		document.getElementById(`${componentId}-${build ? 'actions-' + build.id : 'new'}`)?.focus();
	}

	async function saveName() {
		const name = nameValue.trim();
		if (!editor || !name || isAnyActionWorking()) return;
		const { build } = editor;
		if (build) {
			if (name !== build.name) {
				await runAction('rename-build', () => onRenameBuild?.(build.id, name));
				if (localError) return;
				if (!visibleBuilds.some(row => row.id === build.id)) draftQuery = '';
				showFeedback('Build renamed');
			}
			await finishEdit();
		} else {
			await runAction('create-build', () => onCreateBuild?.(name));
			if (!localError && !error) {
				clearSheetState();
				open = false;
			}
		}
	}

	async function duplicateBuild(build: BuildSummary) {
		await runAction('duplicate-build', () => onDuplicateBuild?.(build.id));
		if (!localError && !error) {
			draftQuery = '';
			showFeedback('Build duplicated');
			await tick();
			document.getElementById(`${componentId}-open-${activeBuildId}`)?.focus();
		}
	}

	async function selectBuild(id: string) {
		if (isAnyActionWorking()) return;
		if (id !== activeBuildId) {
			if (!onSelectBuild) return;
			await runAction('select-build', () => onSelectBuild?.(id));
		}
		if (!localError && !error) {
			clearSheetState();
			open = false;
		}
	}

	function clearSheetState() {
		onClearBackup?.();
		editor = null;
		nameValue = '';
		feedback = '';
		draftQuery = '';
		localError = null;
		clearCopyResult();
		restorePhrase = '';
		restoreAttempted = false;
	}

	function handleEscape(event: KeyboardEvent) {
		if (activeTab !== 'drafts' || event.isComposing) return;
		if (editor) {
			event.preventDefault();
			void finishEdit();
		} else if (draftQuery) {
			event.preventDefault();
			clearSearch();
		}
	}

	function focusSearch(event: KeyboardEvent) {
		if (activeTab !== 'drafts' || editor || event.key !== '/' || event.isComposing ||
			event.metaKey || event.ctrlKey || event.altKey || event.target === draftSearch) return;
		event.preventDefault();
		draftSearch?.select();
	}

	function clearSearch() {
		draftQuery = '';
		draftSearch?.focus();
	}

	async function createSnapshot() {
		if (isAnyActionWorking()) return;
		const version = buildVersion;
		clearCopyResult();
		const attempt = copyAttempt;
		const link = await runAction('create-snapshot', onCreateSnapshot);
		if (!localError) snapshotVersion = version;
		if (!link || attempt !== copyAttempt || !open || activeTab !== 'share') return;
		if (version !== buildVersion) {
			localError = 'The build changed before the snapshot was ready. Copy the link again for the latest version.';
			return;
		}
		await copyText(link, 'snapshot');
	}

	// A button that becomes disabled or disappears during a request can leave focus on the page.
	async function restoreShareFocus(control: string) {
		await tick();
		if (!open || activeTab !== 'share' || recoveryDialogOpen || document.activeElement !== document.body) return;
		document.getElementById(`${componentId}-${control}`)?.focus();
	}

	async function startLiveShare() {
		await runAction('create-live-share', onCreateLiveShare);
		await restoreShareFocus(activeShare ? 'view-copy' : 'live-create');
	}

	async function restoreIdentity() {
		if (isAnyActionWorking()) return;
		restoreAttempted = true;
		if (restoreWordCount !== 24) return;
		await runAction('restore-identity', () => onRestoreIdentity?.(restorePhrase.trim()));
		if (!localError) {
			restorePhrase = '';
			restoreAttempted = false;
		}
	}

	async function refreshRecoveredLiveShares() {
		await runAction('refresh-recovered-shares', onRefreshRecoveredLiveShares);
	}

	async function attachRecoveredLiveShare(share: RecoveredLiveShareSummary) {
		attachingRecoveredSlug = share.publicSlug;
		await runAction('attach-recovered-share', () =>
			onAttachRecoveredLiveShare?.(share.publicSlug)
		);
		if (!localError) activeTab = 'share';
		attachingRecoveredSlug = null;
	}

	async function revealRecoveryPhrase() {
		await runAction('reveal-recovery', onRevealRecoveryPhrase);
	}

	function clearCopyResult() {
		copyAttempt++;
		clearTimeout(copyTimer);
		copyResult = null;
	}

	async function copyText(value: string, target: CopyTarget) {
		clearCopyResult();
		const attempt = copyAttempt;
		try {
			await navigator.clipboard.writeText(value);
		} catch {
			if (attempt !== copyAttempt) return;
			copyResult = { target, value, copied: false };
			await tick();
			const input = document.getElementById(`${componentId}-${target}-link`);
			if (input instanceof HTMLInputElement) input.select();
			return;
		}
		if (attempt !== copyAttempt) return;
		copyResult = { target, value, copied: true };
		copyTimer = setTimeout(clearCopyResult, 2200);
	}

	function openConfirmation(nextConfirmation: Confirmation) {
		confirmedShareAction = null;
		confirmation = nextConfirmation;
		confirmationOpen = true;
	}

	function shareFocusTarget(kind: Confirmation['kind']) {
		if (!activeShare) return 'live-create';
		return kind === 'rotate' && activeShare.editUrl ? 'edit-copy' : 'view-copy';
	}

	async function confirmAction() {
		if (!confirmation || isAnyActionWorking()) return;
		const selected = confirmation;
		confirmationOpen = false;
		if ('share' in selected) {
			// This dialog can outlive the build or permissions it was opened for.
			if (
				!open || activeTab !== 'share' || mode === 'live-view' || activeShare?.access !== 'owner' ||
				activeShare.viewUrl !== selected.share.viewUrl ||
				activeShare.editUrl !== selected.share.editUrl ||
				activeShare.pinned !== selected.share.pinned ||
				(selected.kind === 'unpin' && (
					activeShare.lastEditedAt !== selected.share.lastEditedAt ||
					getConfirmationCopy(selected).destructive !== confirmationCopy.destructive
				))
			) {
				localError = 'Sharing changed. Review the current links and try again.';
				return;
			}
			clearCopyResult();
			confirmedShareAction = selected.kind;
		}
		if (selected.kind === 'delete-build') {
			await runAction('delete-build', () => onDeleteBuild?.(selected.build.id));
		} else if (selected.kind === 'reset-build') {
			await runAction('reset-build', () => onResetBuild?.(selected.build.id));
		} else if (selected.kind === 'pin') {
			await runAction('pin-live-share', () => onPinLiveShare?.(true));
		} else if (selected.kind === 'unpin') {
			await runAction('pin-live-share', () => onPinLiveShare?.(false));
		} else if (selected.kind === 'rotate') {
			await runAction('rotate-edit-link', onRotateEditLink);
		} else {
			await runAction('stop-live-share', onStopLiveShare);
		}
		// Slow requests may finish after the confirmation dialog has closed.
		if ('share' in selected) await restoreShareFocus(shareFocusTarget(selected.kind));
		if (!localError && !error) {
			if (selected.kind === 'delete-build') showFeedback('Build deleted');
			if (selected.kind === 'reset-build') showFeedback('Build reset');
			if (selected.kind === 'pin' && activeShare?.pinned) showFeedback('Live link pinned');
			if (selected.kind === 'unpin' && !activeShare?.pinned) {
				showFeedback(activeShare ? 'Live link unpinned' : 'Live sharing expired');
			}
			if (selected.kind === 'rotate' && activeShare?.editUrl && activeShare.editUrl !== selected.share.editUrl) {
				showFeedback('New edit link ready to copy');
			}
			if (selected.kind === 'stop' && !activeShare) showFeedback('Live sharing stopped');
		}
	}

	function getConfirmationCopy(current: Confirmation | null) {
		if (!current) {
			return { title: '', description: '', action: '', destructive: false };
		}
		if (current.kind === 'delete-build') {
			return {
				title: `Delete “${current.build.name}”?`,
				description:
					'The draft will be deleted from this browser. Existing live links and snapshots will still work.',
				action: 'Delete build',
				destructive: true
			};
		}
		if (current.kind === 'reset-build') {
			return {
				title: `Reset “${current.build.name}”?`,
				description: 'This restores the default stats, buffs and combat settings and clears both changes.',
				action: 'Reset build',
				destructive: true
			};
		}
		if (current.kind === 'pin') {
			return {
				title: 'Keep this link active?',
				description: 'The link will stay active until you unpin it or stop sharing.',
				action: 'Pin link',
				destructive: false
			};
		}
		if (current.kind === 'unpin') {
			const expiry = Date.parse(current.share.lastEditedAt ?? '') + LIVE_BUILD_TTL_DAYS * 86_400_000;
			if (expiry <= Date.now()) {
				return {
					title: 'Unpin and expire both links?',
					description:
						`The last edit was at least ${LIVE_BUILD_TTL_DAYS} days ago. Both links will stop working immediately. To keep sharing, save an edit before unpinning.`,
					action: 'Unpin and expire',
					destructive: true
				};
			}
			return {
				title: 'Unpin this live link?',
				description: Number.isFinite(expiry)
					? `Both links will expire on ${dateFormatter.format(expiry)} unless someone edits the build first.`
					: `Both links expire ${LIVE_BUILD_TTL_DAYS} days after the last edit. Older builds expire immediately.`,
				action: 'Unpin link',
				destructive: false
			};
		}
		if (current.kind === 'rotate') {
			return {
				title: current.share.editUrl ? 'Replace the edit link?' : 'Create a new edit link?',
				description:
					'The old link will stop working. Everyone else will need the new link to edit again. The view link will stay the same.',
				action: current.share.editUrl ? 'Replace edit link' : 'Create edit link',
				destructive: true
			};
		}
		return {
			title: 'Stop sharing this build?',
			description:
				'This permanently deletes the live build and disables both links. Saved drafts and snapshot links will still work.',
			action: 'Stop sharing',
			destructive: true
		};
	}

	function formatTimestamp(value: string | null | undefined) {
		if (!value) return null;
		const timestamp = new Date(value);
		if (Number.isNaN(timestamp.valueOf())) return value;
		return dateFormatter.format(timestamp);
	}

	const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
	const shortTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' });

	function editedDate(value: string) {
		const timestamp = new Date(value);
		if (Number.isNaN(timestamp.valueOf())) return value;
		const today = new Date();
		if (timestamp.toDateString() === today.toDateString()) return shortTime.format(timestamp);
		if (timestamp.getFullYear() !== today.getFullYear()) return timestamp.toLocaleDateString('en-US');
		return shortDate.format(timestamp);
	}
</script>

{#snippet copyButton(target: LinkTarget, url: string | null)}
	{const snapshot = $derived(target === 'snapshot')}
	{const copied = $derived(copiedTarget === target && copyResult?.value === url)}
	<Button
		id={`${componentId}-${target}-copy`}
		variant={target === 'view' || (snapshot && !activeShare) ? 'default' : 'outline'}
		aria-label={`Copy ${target} link`}
		aria-describedby={`${componentId}-${target}-hint`}
		aria-busy={snapshot && isWorking('create-snapshot')}
		disabled={snapshot
			? !url && (!onCreateSnapshot || (isAnyActionWorking() && !isWorking('create-snapshot')))
			: isWorking('stop-live-share') || (target === 'edit' && isWorking('rotate-edit-link'))}
		onclick={() => url ? copyText(url, target) : createSnapshot()}
	>
		{#if copied}
			<CheckIcon data-icon="inline-start" /> Copied
		{:else}
			{#if snapshot && isWorking('create-snapshot')}<Spinner data-icon="inline-start" />{:else}<CopyIcon data-icon="inline-start" />{/if}
			{snapshot ? 'Copy snapshot link' : 'Copy'}
		{/if}
	</Button>
{/snippet}

{#snippet manualLink(target: LinkTarget, url: string | null)}
	{#if url && copyResult?.target === target && copyResult.value === url && !copyResult.copied}
		<Field.Field class="gap-2">
			<Field.Description role="alert" id={`${componentId}-${target}-manual`}>
				Clipboard blocked. Copy the selected {target} link manually.
			</Field.Description>
			<Input
				id={`${componentId}-${target}-link`}
				aria-label={`${target} link`}
				aria-describedby={`${componentId}-${target}-manual`}
				value={url}
				readonly
				onfocus={(event) => event.currentTarget.select()}
			/>
		</Field.Field>
	{/if}
{/snippet}

{#snippet liveLink(target: 'view' | 'edit', url: string)}
	<div class="link-row">
		{#if target === 'view'}<GlobeIcon />{:else}<LockIcon />{/if}
		<div class="min-w-0 flex-1">
			<strong>{target === 'view' ? 'View link' : 'Edit link'}</strong>
			<p id={`${componentId}-${target}-hint`}>
				{target === 'view' ? 'Anyone with this link can follow edits.' : 'Anyone with this secret link can edit.'}
			</p>
		</div>
		{@render copyButton(target, url)}
	</div>
	{@render manualLink(target, url)}
{/snippet}

{#snippet avatar(build: BuildSummary)}
	<span class="portrait">
		{#if build.classPreset}
			<ClassPortrait art={getClassArt(build.classPreset)} />
		{:else}
			<img src={mascot} alt="" width="34" height="34" />
		{/if}
	</span>
{/snippet}

{#snippet nameEditor()}
	<form class="edit-name" onsubmit={(event) => { event.preventDefault(); saveName(); }}>
		<InputGroup.Root>
			<InputGroup.Input id={`${componentId}-draft-name`}
				aria-label={editor?.build ? `Rename ${editor.build.name}` : 'New build name'}
				placeholder="Name your build" autocomplete="off"
				maxlength={MAX_LOCAL_BUILD_NAME_LENGTH} bind:value={nameValue} />
			<InputGroup.Addon align="inline-end">
				<InputGroup.Button size="icon-sm" aria-label="Cancel" title="Cancel" onclick={finishEdit}>
					<XIcon />
				</InputGroup.Button>
				<InputGroup.Button type="submit" size="sm" variant="default"
					disabled={!nameValue.trim() || isAnyActionWorking()}>
					{#if isWorking('create-build') || isWorking('rename-build')}<Spinner />{/if}
					{editor?.build ? 'Save' : 'Create'}
				</InputGroup.Button>
			</InputGroup.Addon>
		</InputGroup.Root>
	</form>
{/snippet}

<Sheet.Root bind:open onOpenChange={(next) => { if (!next) clearSheetState(); }}>
	<Sheet.Content side="right" class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
		onEscapeKeydown={handleEscape} onkeydown={focusSearch}>
		<PocketHeader title="Builds" character="Star Seeker">
			<span class="library-status" role="status">
				{#if notice && !statusError}
					<CircleCheckIcon class="text-positive" /> {notice}
				{:else}
					{#if effectiveStatus.kind === 'creating' || effectiveStatus.kind === 'syncing'}
						<Spinner />
					{:else if effectiveStatus.kind === 'saved' || effectiveStatus.kind === 'synced'}
						<CircleCheckIcon />
					{:else}
						<CloudIcon />
					{/if}
					{effectiveStatus.label ?? statusLabel(effectiveStatus.kind)}
				{/if}
			</span>
		</PocketHeader>

		<div class="library flex min-h-0 flex-1 flex-col gap-4">
			<span class="sr-only" role="status">
				{#if copiedTarget && copiedTarget !== 'recovery'}Copied {copiedTarget} link{/if}
			</span>
			{#if statusError || effectiveStatus.detail || effectiveStatus.kind === 'error'}
				<Alert.Root class="mx-[var(--sheet-pad)] max-h-[25dvh] w-auto shrink-0 overflow-y-auto rounded-md" variant={statusError || effectiveStatus.kind === 'error' ? 'destructive' : 'default'}>
					<AlertCircleIcon />
					{#if backupError}
						<Alert.Title>Couldn’t import backup</Alert.Title>
					{:else if effectiveStatus.kind === 'error'}
						<Alert.Title>Couldn’t sync</Alert.Title>
					{/if}
					<Alert.Description>
						{statusError ?? effectiveStatus.detail ?? 'Your changes remain on this device. Try syncing again.'}
					</Alert.Description>
					{#if !backupError && effectiveStatus.kind === 'error' && onRetry}
						<div class="col-span-full mt-3">
							<Button
								variant="outline"
								size="sm"
								disabled={isAnyActionWorking()}
								onclick={() => runAction('retry', onRetry)}
							>
								{#if isWorking('retry')}<Spinner data-icon="inline-start" />{:else}<RefreshCwIcon data-icon="inline-start" />{/if}
								Retry
							</Button>
						</div>
					{/if}
				</Alert.Root>
			{/if}

			<Tabs.Root bind:value={activeTab} class="min-h-0 flex-1 gap-0" onValueChange={clearSheetState}>
				<Tabs.List class="pocket-tabs mx-[var(--sheet-pad)]" aria-label="Build tools">
					<Tabs.Trigger value="drafts">Drafts <span class="count">{builds.length}</span></Tabs.Trigger>
					<Tabs.Trigger value="share" id={`${componentId}-share`}><Share2Icon /> Share</Tabs.Trigger>
					<Tabs.Trigger value="backup"><ArchiveIcon /> Backup</Tabs.Trigger>
				</Tabs.List>

				<Tabs.Content value="drafts" class="min-h-0 overflow-y-auto">
					<div class="flex flex-col gap-4 pb-2">
						{#if mode !== 'device'}
							<Alert.Root>
								{#if mode === 'snapshot-view'}
									<FileTextIcon />
									<Alert.Title>Snapshot preview</Alert.Title>
									<Alert.Description>
										This permanent link is read-only. Save a copy to edit it on this device.
									</Alert.Description>
								{:else if mode === 'live-view'}
									<CloudIcon />
									<Alert.Title>Viewing a live build</Alert.Title>
									<Alert.Description>
										Follow changes as they happen or save your own copy to edit.
									</Alert.Description>
								{:else}
									<CloudIcon />
									<Alert.Title>Editing a live build</Alert.Title>
									<Alert.Description>
										Everyone with the link sees your saved changes.
									</Alert.Description>
								{/if}
								<div class="col-span-full mt-3 flex flex-wrap gap-2">
									{#if onForkToDrafts}
										<Button
											size="sm"
											disabled={isAnyActionWorking()}
											onclick={() => runAction('fork-to-drafts', onForkToDrafts)}
										>
											{#if isWorking('fork-to-drafts')}<Spinner data-icon="inline-start" />{:else}<GitForkIcon data-icon="inline-start" />{/if}
											Save a copy
										</Button>
									{/if}
									{#if onOpenDrafts}
										<Button
											variant="outline"
											size="sm"
											disabled={isAnyActionWorking()}
											onclick={() => runAction('open-drafts', onOpenDrafts)}
										>
											Open my drafts
										</Button>
									{/if}
								</div>
							</Alert.Root>
						{/if}

						{#if editor && !editor.build}
							{@render nameEditor()}
						{:else}
							<div class="library-tools">
								<InputGroup.Root>
									<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
									<InputGroup.Input aria-label="Search drafts" aria-keyshortcuts="/" placeholder="Search drafts" autocomplete="off"
										bind:ref={draftSearch} bind:value={draftQuery}
										onkeydown={(event) => {
											if (event.key === 'Enter' && !event.isComposing && visibleBuilds.length) {
												event.preventDefault();
												selectBuild(visibleBuilds[0].id);
											}
										}}
									/>
									{#if draftQuery}
										<InputGroup.Addon align="inline-end">
											<InputGroup.Button size="icon-sm" aria-label="Clear search" onclick={clearSearch}>
												<XIcon />
											</InputGroup.Button>
										</InputGroup.Addon>
									{:else}
										<InputGroup.Addon align="inline-end" class="search-hint" aria-hidden="true">
											<kbd>/</kbd>
										</InputGroup.Addon>
									{/if}
								</InputGroup.Root>
								{#if onCreateBuild}
									<Button size="lg" id={`${componentId}-new`} disabled={isAnyActionWorking()} onclick={() => beginEdit()}>
										<PlusIcon data-icon="inline-start" /> New build
									</Button>
								{/if}
							</div>
						{/if}

						<div>
							{#if draftQuery}
								<span role="status" class="sr-only">{visibleBuilds.length} matching drafts</span>
							{/if}
							{#each visibleBuilds as build (build.id)}
								{const current = $derived(build.id === activeBuildId)}
								<div class="build" data-current={current}>
									{#if editor?.build?.id === build.id}
										{@render nameEditor()}
									{:else}
										<button type="button" class="open-build" id={`${componentId}-open-${build.id}`}
											aria-label={current ? `Return to ${build.name}` : `Open ${build.name}`}
											aria-describedby={`${componentId}-info-${build.id}`}
											aria-current={current || undefined}
											disabled={isAnyActionWorking() || (!current && !onSelectBuild)}
											onclick={() => selectBuild(build.id)}>
											{@render avatar(build)}
											<span class="build-text">
												<span class="name" title={build.name}>{build.name}</span>
												<span class="details" id={`${componentId}-info-${build.id}`}>
													{#if build.hasLiveShare}
														<span class="live">
															{#if build.liveSharePinned}<PinIcon /> Pinned{:else}<CloudIcon /> Live{/if}
														</span>
													{/if}
													<span class="truncate" title={[build.classPreset, build.target].filter(Boolean).join(' · ')}>
														{[build.classPreset, build.target].filter(Boolean).join(' · ') || 'No class selected'}
													</span>
												</span>
											</span>
											<span class="meta">
												{#if current}<span class="current"><CheckIcon /> Current</span>{/if}
												<time datetime={build.updatedAt} title={`Edited ${formatTimestamp(build.updatedAt)}`}>
													{editedDate(build.updatedAt)}
												</time>
											</span>
										</button>
										{#if onRenameBuild || onDuplicateBuild || (current && onResetBuild) || onDeleteBuild}
											<Menu.Root>
												<Menu.Trigger id={`${componentId}-actions-${build.id}`}>
													{#snippet child({ props })}
														<Button {...props}
															aria-label={`Actions for ${build.name}`} title="Build actions"
															size="icon" variant="ghost" disabled={isAnyActionWorking()}>
															<EllipsisIcon />
														</Button>
													{/snippet}
												</Menu.Trigger>
												<PocketMenu class="w-48">
													{#if onRenameBuild}
														<Menu.Item onSelect={() => beginEdit(build)}><PencilIcon /> Rename</Menu.Item>
													{/if}
													{#if onDuplicateBuild}
														<Menu.Item onSelect={() => duplicateBuild(build)}><CopyIcon /> Duplicate</Menu.Item>
													{/if}
													{#if current}
														<Menu.Item onSelect={async () => {
															activeTab = 'share';
															await tick();
															document.getElementById(`${componentId}-share`)?.focus();
														}}><Share2Icon /> Share</Menu.Item>
													{/if}
													{#if (current && onResetBuild) || onDeleteBuild}<Menu.Separator />{/if}
													{#if current && onResetBuild}
														<Menu.Item aria-label={`Reset ${build.name}`}
															onSelect={() => openConfirmation({ kind: 'reset-build', build })}>
															<RotateCwIcon /> Reset build
														</Menu.Item>
													{/if}
													{#if onDeleteBuild}
														<Menu.Item class="danger" aria-label={`Delete ${build.name}`}
															onSelect={() => openConfirmation({ kind: 'delete-build', build })}>
															<Trash2Icon /> Delete build
														</Menu.Item>
													{/if}
												</PocketMenu>
											</Menu.Root>
										{/if}
									{/if}
								</div>
							{:else}
								<Empty.Root>
									<Empty.Header>
										<Empty.Media variant="icon"><FolderIcon /></Empty.Media>
										<Empty.Title>{draftQuery ? 'No matching drafts' : 'No drafts yet'}</Empty.Title>
										<Empty.Description>
											{draftQuery ? 'Try a build name, class or target.' : 'Create a build to start comparing stats.'}
										</Empty.Description>
									</Empty.Header>
									{#if draftQuery}
										<Button variant="outline" onclick={clearSearch}>Show all drafts</Button>
									{/if}
								</Empty.Root>
							{/each}
						</div>
						{#if onImportBackup}
							<Button class="self-start text-muted-foreground" variant="ghost" disabled={isAnyActionWorking()}
								onclick={() => runAction('import-backup', onImportBackup)}>
								<UploadIcon /> Import backup
							</Button>
						{/if}
					</div>
				</Tabs.Content>

				<Tabs.Content value="share" class="min-h-0 overflow-y-auto">
					<div class="flex flex-col gap-4 pb-2">
						<div class="sharing-for">
							{#if currentBuild}
								{@render avatar(currentBuild)}
							{:else}
								<FolderIcon class="size-6" />
							{/if}
							<div class="min-w-0">
								<div class="text-xs font-medium text-muted-foreground">Sharing</div>
								<div class="name" title={buildName ?? currentBuild?.name}>{buildName ?? currentBuild?.name}</div>
							</div>
						</div>
						{#if activeShare}
							{const share = $derived(activeShare)}
							<section>
								<div class="flex items-center justify-between gap-2">
									<h3><CloudIcon /> Live links</h3>
									<Badge variant="secondary">{share.access === 'owner' ? 'Owner' : share.access === 'viewer' ? 'View only' : 'Can edit'}</Badge>
								</div>
								<p>
									{#if share.pinned}
										Pinned · No expiration
									{:else if share.expiresAt}
										Expires {formatTimestamp(share.expiresAt)} unless edited.
									{:else}
										Expires {LIVE_BUILD_TTL_DAYS} days after the last edit.
									{/if}
								</p>
								{@render liveLink('view', share.viewUrl)}
								{#if share.editUrl && share.access !== 'viewer'}
									{@render liveLink('edit', share.editUrl)}
								{/if}
								{#if share.access === 'owner' && mode !== 'live-view'}
									<div class="share-actions flex flex-wrap gap-2">
										{#if onPinLiveShare}
											<Button variant="outline" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: share.pinned ? 'unpin' : 'pin', share })}>
												{#if isWorking('pin-live-share')}<Spinner data-icon="inline-start" />{:else if share.pinned}<PinOffIcon data-icon="inline-start" />{:else}<PinIcon data-icon="inline-start" />{/if}
												{share.pinned ? 'Unpin' : 'Pin link'}
											</Button>
										{/if}
										{#if onRotateEditLink}
											<Button variant="outline" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'rotate', share })}>
												{#if isWorking('rotate-edit-link')}<Spinner data-icon="inline-start" />{:else}<RefreshCwIcon data-icon="inline-start" />{/if}
												{share.editUrl ? 'Replace edit link' : 'Create edit link'}
											</Button>
										{/if}
										{#if onStopLiveShare}
											<Button variant="destructive" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'stop', share })}>
												{#if isWorking('stop-live-share')}<Spinner data-icon="inline-start" />{:else}<LinkOffIcon data-icon="inline-start" />{/if}
												Stop sharing
											</Button>
										{/if}
									</div>
								{/if}
							</section>
						{/if}

						{#if currentSnapshotUrl || onCreateSnapshot}
							<section>
								<h3><LinkIcon /> Snapshot</h3>
								<p id={`${componentId}-snapshot-hint`}>A read-only copy stored in the link. Later edits won’t change it.</p>
								<div>
									{@render copyButton('snapshot', currentSnapshotUrl)}
								</div>
								{@render manualLink('snapshot', currentSnapshotUrl)}
							</section>
						{:else if !activeShare && !onCreateLiveShare && !onForkToDrafts}
							<p class="text-muted-foreground">Share links are unavailable until the build loads.</p>
						{/if}

						{#if !activeShare && onCreateLiveShare}
							<section>
								<h3><CloudIcon /> Live link</h3>
								<p>Get separate links for viewing and editing. Both expire {LIVE_BUILD_TTL_DAYS} days after the last edit unless pinned.</p>
								<div class="safety">
									<ShieldCheckIcon />
									<p><strong>Live builds are public.</strong> Don’t include private information. Only send the edit link to people you trust.</p>
								</div>
								<Button id={`${componentId}-live-create`} class="self-start" variant="outline"
									disabled={isAnyActionWorking()} onclick={startLiveShare}>
									{#if isWorking('create-live-share')}<Spinner data-icon="inline-start" /> Creating live link…{:else}<CloudIcon data-icon="inline-start" /> Create live link{/if}
								</Button>
							</section>
						{:else if !activeShare && onForkToDrafts}
							<section>
								<h3><CloudIcon /> Live link</h3>
								<p>Save a copy to your drafts to start a new live link.</p>
								<Button class="self-start" variant="outline" disabled={isAnyActionWorking()}
									onclick={() => runAction('fork-to-drafts', onForkToDrafts)}>
									{#if isWorking('fork-to-drafts')}<Spinner />{:else}<GitForkIcon />{/if}
									Save a copy
								</Button>
							</section>
						{/if}
					</div>
				</Tabs.Content>

				<Tabs.Content value="backup" class="min-h-0 overflow-y-auto">
					<div class="flex flex-col gap-4 pb-2">
						<section>
							<h3>Draft backups</h3>
							<p>Download drafts as JSON. Backups exclude live links and edit access.</p>
							<div class="file-actions">
								{#if onExportCurrent}
									<button type="button" disabled={isAnyActionWorking()} onclick={() => runAction('export-current', onExportCurrent)}>
										<FileTextIcon />
										<span><strong>Export build</strong><span>{buildName ?? currentBuild?.name}</span></span>
										{#if isWorking('export-current')}<Spinner />{:else}<DownloadIcon />{/if}
									</button>
								{/if}
								{#if onExportLibrary}
									<button type="button" disabled={isAnyActionWorking()} onclick={() => runAction('export-library', onExportLibrary)}>
										<ArchiveIcon />
										<span><strong>Export all drafts</strong><span>{builds.length} {builds.length === 1 ? 'draft' : 'drafts'} on this device</span></span>
										{#if isWorking('export-library')}<Spinner />{:else}<DownloadIcon />{/if}
									</button>
								{/if}
								{#if onImportBackup}
									<button type="button" disabled={isAnyActionWorking()} onclick={() => runAction('import-backup', onImportBackup)}>
										<FolderIcon />
										<span><strong>Import backup</strong><span>Add copies to your drafts</span></span>
										{#if isWorking('import-backup')}<Spinner />{:else}<UploadIcon />{/if}
									</button>
								{/if}
							</div>
						</section>

						<section>
							<h3>Live build recovery</h3>
							<p>Your 24-word phrase lets you manage live builds on other devices. Keep it private.</p>
							<div class="flex flex-wrap gap-3">
								{#if onRevealRecoveryPhrase || recoveryWords.length > 0}
									<Button
										variant="outline"
										disabled={isAnyActionWorking()}
										onclick={() => recoveryWords.length > 0 ? (recoveryDialogOpen = true) : revealRecoveryPhrase()}
									>
										{#if isWorking('reveal-recovery')}<Spinner data-icon="inline-start" />{:else}<FileKeyIcon data-icon="inline-start" />{/if}
										Show recovery phrase
									</Button>
								{/if}
							</div>

							{#if onRestoreIdentity}
								<Separator />
								<details class="group" ontoggle={(event) => {
									if (!event.currentTarget.open) {
										restorePhrase = '';
										restoreAttempted = false;
									}
								}}>
									<summary class="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md py-1 font-medium">
										Recover builds on this device
										<ChevronDownIcon class="size-4 shrink-0 transition-transform group-open:rotate-180" />
									</summary>
									<form class="mt-4" onsubmit={(event) => { event.preventDefault(); restoreIdentity(); }}>
										<Field.Group>
											<Field.Field data-invalid={restoreInvalid || undefined}>
												<div class="flex items-center justify-between gap-3">
													<Field.Label for={`${componentId}-recovery-phrase`}>Recovery phrase</Field.Label>
													<span class={['text-xs tabular-nums', {
														'text-muted-foreground': restoreWordCount < 24,
														'text-positive': restoreWordCount === 24,
														'text-destructive': restoreWordCount > 24
													}]}>{restoreWordCount} / 24 words</span>
												</div>
												<Textarea
													id={`${componentId}-recovery-phrase`}
													rows={4}
													placeholder="Enter 24 words separated by spaces"
													spellcheck="false"
													autocomplete="off"
													autocapitalize="none"
													aria-invalid={restoreInvalid || undefined}
													aria-describedby={`${componentId}-recovery-hint`}
													bind:value={restorePhrase}
												/>
												{#if restoreInvalid}
													<Field.Error>Enter exactly 24 words.</Field.Error>
												{/if}
												<Field.Description id={`${componentId}-recovery-hint`}>
													Save this device’s phrase first. Recovery switches which live builds you can manage. Your local drafts stay here.
												</Field.Description>
												<Button type="submit" disabled={isAnyActionWorking() || !restoreWordCount}>
													{#if isWorking('restore-identity')}<Spinner data-icon="inline-start" />{:else}<FileKeyIcon data-icon="inline-start" />{/if}
													Restore and find builds
												</Button>
											</Field.Field>
										</Field.Group>
									</form>
								</details>
							{/if}
						</section>

						{#if onRefreshRecoveredLiveShares || recoveredLiveSharesStatus !== 'idle'}
							<section>
								<div class="flex items-start justify-between gap-3">
									<div class="flex min-w-0 flex-col gap-1">
										<h3>Your live builds</h3>
										<p class="text-muted-foreground text-sm">
											Save an editable draft from a live build.
										</p>
									</div>
									{#if onRefreshRecoveredLiveShares}
										<Button
											variant="outline"
											size="icon-sm"
											aria-label="Refresh active live shares"
											title="Refresh active live shares"
											disabled={isAnyActionWorking()}
											onclick={refreshRecoveredLiveShares}
										>
											{#if isWorking('refresh-recovered-shares') || recoveredLiveSharesStatus === 'loading'}<Spinner />{:else}<RefreshCwIcon />{/if}
										</Button>
									{/if}
								</div>

								{#if recoveredLiveSharesStatus === 'loading' && recoveredLiveShares.length === 0}
									<Empty.Root class="p-4">
										<Empty.Header>
											<Empty.Media variant="icon"><Spinner /></Empty.Media>
											<Empty.Title>Finding active shares…</Empty.Title>
										</Empty.Header>
									</Empty.Root>
								{:else if recoveredLiveSharesStatus === 'error' && recoveredLiveShares.length === 0}
									<Alert.Root variant="destructive">
										<AlertCircleIcon />
										<Alert.Title>Couldn’t find your live shares</Alert.Title>
										<Alert.Description>
											{recoveredLiveSharesError ?? 'Try refreshing in a moment.'}
										</Alert.Description>
									</Alert.Root>
								{:else if recoveredLiveSharesStatus === 'ready' && recoveredLiveShares.length === 0}
									<Empty.Root class="p-4">
										<Empty.Header>
											<Empty.Media variant="icon"><CloudIcon /></Empty.Media>
											<Empty.Title>No active live shares</Empty.Title>
											<Empty.Description>
												Live builds appear here until the link expires or you stop sharing.
											</Empty.Description>
										</Empty.Header>
									</Empty.Root>
								{:else if recoveredLiveShares.length > 0}
									{#if recoveredLiveSharesError}
										<Alert.Root variant="destructive">
											<AlertCircleIcon />
											<Alert.Title>Refresh failed</Alert.Title>
											<Alert.Description>{recoveredLiveSharesError}</Alert.Description>
										</Alert.Root>
									{/if}
									<div class="flex flex-col gap-3">
										{#each recoveredLiveShares as share (share.publicSlug)}
											<div class="recovered">
												<div class="flex flex-wrap items-center gap-2">
													<span class="name" title={share.title}>{share.title}</span>
													{#if share.attached}<Badge variant="secondary">On this device</Badge>{/if}
													{#if share.pinned}<Badge variant="outline"><PinIcon /> Pinned</Badge>{/if}
												</div>
												<p class="text-[.8125rem] text-muted-foreground">
													Edited {formatTimestamp(share.lastEditedAt)} · revision {share.revision}
													{#if !share.pinned && share.expiresAt}<br />Expires {formatTimestamp(share.expiresAt)}{/if}
												</p>
												<Button
													size="sm" variant="outline" class="mt-1 self-start"
													disabled={!onAttachRecoveredLiveShare || isAnyActionWorking()}
													onclick={() => attachRecoveredLiveShare(share)}
												>
													{#if isWorking('attach-recovered-share') && attachingRecoveredSlug === share.publicSlug}<Spinner />{:else}<LaptopIcon />{/if}
													{share.attached ? 'Open device draft' : 'Attach to this device'}
												</Button>
											</div>
										{/each}
									</div>
								{/if}
							</section>
						{/if}
					</div>
				</Tabs.Content>
			</Tabs.Root>
		</div>
	</Sheet.Content>
</Sheet.Root>

<AlertDialog.Root bind:open={confirmationOpen} onOpenChangeComplete={(visible) => {
	if (!visible && confirmedShareAction) void restoreShareFocus(shareFocusTarget(confirmedShareAction));
}}>
	<AlertDialog.Content class="max-h-[calc(100dvh-2rem)] overflow-y-auto wrap-anywhere"
		onOpenAutoFocus={(event) => {
			event.preventDefault();
			document.getElementById(`${componentId}-cancel`)?.focus();
		}}
		onCloseAutoFocus={(event) => {
			if (confirmation && 'build' in confirmation) {
				event.preventDefault();
				const trigger = document.getElementById(`${componentId}-actions-${confirmation.build.id}`);
				(trigger ?? draftSearch)?.focus({ preventScroll: true });
			} else if (confirmedShareAction) {
				event.preventDefault();
			}
			confirmation = null;
		}}>
		<AlertDialog.Header>
			{#if confirmation && 'build' in confirmation}
				<AlertDialog.Media class="size-10">
					{@render avatar(confirmation.build)}
				</AlertDialog.Media>
			{/if}
			<AlertDialog.Title>{confirmationCopy.title}</AlertDialog.Title>
			<AlertDialog.Description>{confirmationCopy.description}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel id={`${componentId}-cancel`}>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action variant={confirmationCopy.destructive ? 'destructive' : 'default'} onclick={confirmAction}>
				{confirmationCopy.action}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<Dialog.Root bind:open={recoveryDialogOpen}>
	<Dialog.Content class="max-h-[calc(100dvh-2rem)] overflow-y-auto max-sm:p-4 sm:max-w-lg"
		onCloseAutoFocus={() => {
			clearCopyResult();
			void restoreShareFocus('view-copy');
		}}>
		<Dialog.Header class="pr-10">
			<Dialog.Title>Recovery phrase</Dialog.Title>
			<Dialog.Description>
				Keep all 24 words in order to recover your live builds on another device. Local drafts stay here.
			</Dialog.Description>
		</Dialog.Header>
		{#if recoveryWords.length > 0}
			<div class="grid grid-cols-2 gap-1 rounded-lg bg-muted p-2 min-[400px]:grid-cols-3">
				{#each recoveryWords as word, index (`${index}-${word}`)}
					<div class="flex min-w-0 items-baseline gap-1 rounded-md bg-background px-1.5 py-1.5">
						<span class="text-muted-foreground text-xs tabular-nums">{index + 1}.</span>
						<span class="font-mono text-xs wrap-anywhere">{word}</span>
					</div>
				{/each}
			</div>
			<Alert.Root>
				<ShieldCheckIcon />
				<Alert.Title>Treat it like a password</Alert.Title>
				<Alert.Description>Store it offline. Never paste it into a build or send it with a share link.</Alert.Description>
			</Alert.Root>
		{/if}
		{#if localError || (copyResult?.target === 'recovery' && !copyResult.copied)}
			<Alert.Root variant="destructive">
				<AlertCircleIcon />
				<Alert.Description>{localError ?? 'Clipboard blocked. Write down the words in order.'}</Alert.Description>
			</Alert.Root>
		{/if}
		<Dialog.Footer>
			{#if recoveryWords.length > 0}
				<Button variant="outline" onclick={() => copyText(recoveryWords.join(' '), 'recovery')}>
					{#if copiedTarget === 'recovery'}<CheckIcon data-icon="inline-start" />{:else}<CopyIcon data-icon="inline-start" />{/if}
					{copiedTarget === 'recovery' ? 'Copied' : 'Copy phrase'}
				</Button>
			{/if}
			<Button
				disabled={!onAcknowledgeRecoveryPhrase || isAnyActionWorking()}
				onclick={async () => {
					await runAction('acknowledge-recovery', onAcknowledgeRecoveryPhrase);
					if (!localError) recoveryDialogOpen = false;
				}}
			>
				{#if isWorking('acknowledge-recovery')}<Spinner data-icon="inline-start" />{:else}<CheckIcon data-icon="inline-start" />{/if}
				I saved it
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<style>
	.library-status, .library-tools, .build, .open-build, .details, .live, .current,
	.sharing-for, .file-actions button, h3 {
		display: flex;
		align-items: center;
	}
	.library-status { gap: .375rem; }
	.library-status :global(svg) { width: 1rem; height: 1rem; flex: none; }
	.count {
		padding: .1rem .3rem;
		color: var(--foreground);
		background: var(--secondary);
		font-size: .8125rem;
		font-weight: 690;
		border-radius: .3rem;
		line-height: 1.24;
	}
	:global([aria-selected=true]) .count { color: inherit; background: color-mix(in srgb,currentColor 14%,transparent); }
	.library :global([data-slot=tabs-content]) {
		padding: var(--sheet-pad) var(--sheet-pad) max(var(--sheet-pad), env(safe-area-inset-bottom));
		overscroll-behavior: contain;
	}
	.library :global([data-slot=input-group]) {
		height: 2.625rem;
		border-radius: .625rem;
		background: var(--card);
		border-color: var(--input);
	}
	.library :global([data-slot=input-group]:focus-within) { border-color: var(--ring); }
	.library :global([data-slot=input-group-addon][data-align=inline-end]) {
		padding-inline-end: .3rem;
		margin-inline-end: 0;
		gap: .125rem;
	}
	.library :global([data-slot=input-group-addon] [data-slot=button]) { border-radius: .45rem; }
	.library-tools { gap: .625rem; }
	.library-tools :global(button[id$="-new"]) { height: 2.5rem; }
	.library-tools kbd {
		margin-right: .3rem;
		padding: 0 .35rem;
		background: var(--secondary);
		color: var(--muted-foreground);
		border-radius: .28rem;
		font: 520 .75rem/1.5 var(--font-mono);
	}
	.library-tools :global([data-slot=input-group]:focus-within .search-hint) { display: none; }
	@media (pointer: coarse) {
		.library-tools :global(.search-hint) { display: none; }
	}
	.library-tools :global([data-slot=input-group]) { height: 2.5rem; }
	.edit-name { flex: 1; min-width: 0; }
	.build {
		gap: .125rem;
		padding: 0 .375rem 0 0;
		border-bottom: 1px solid var(--border);
		transition: background .15s;
		min-height: 5rem;
	}
	.build:has(.edit-name) { padding-inline: .75rem; }
	.build[data-current=true], .sharing-for {
		background: var(--highlight);
		box-shadow: inset 3px 0 #ff8254;
	}
	.open-build {
		gap: .8rem;
		flex: 1;
		text-align: left;
		min-width: 0;
		min-height: 5rem;
		padding: .75rem .4rem .75rem .875rem;
	}
	.open-build:focus-visible { outline-offset: -2px; }
	.build-text { flex: 1; min-width: 0; }
	.name {
		display: -webkit-box;
		font: 690 1.125rem/1.3 var(--font-display);
		letter-spacing: -.025em;
		overflow: hidden;
		overflow-wrap: anywhere;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
	}
	.details { margin-top: .2rem; gap: .45rem; font-size: .8125rem; }
	.meta, .details { color: var(--muted-foreground); }
	.meta {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		font-size: .75rem;
		gap: .3rem;
		font-variant-numeric: tabular-nums;
	}
	.live, .current { gap: .2rem; font-weight: 600; font-size: .75rem; }
	.current {
		background: var(--pocket);
		color: var(--pocket-ink);
		border-radius: .375rem;
		padding: .1rem .42rem;
	}
	.live :global(svg), .current :global(svg) { width: .85rem; height: .85rem; }
	.live { color: var(--positive); }
	.portrait {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		flex: none;
		background: var(--secondary);
		border-radius: 50%;
		transition: transform .2s cubic-bezier(.2,.75,.3,1.4);
	}
	.portrait :global(.avatar) { width: 100%; height: 100%; }
	@media (hover: hover) {
		.build[data-current=false]:has(.open-build:hover), .file-actions button:hover { background: var(--muted); }
		.open-build:hover .portrait { transform: translateY(-1px) scale(1.06) rotate(-5deg); }
		.file-actions button:hover :global(svg:last-child) { color: var(--foreground); translate: 0 2px; }
	}
	.sharing-for {
		gap: .8rem;
		min-width: 0;
		padding: .875rem;
	}
	section { display: flex; flex-direction: column; gap: .875rem; padding-block: .18rem .35rem; }
	.recovered { display: flex; flex-direction: column; gap: .4rem; padding-block: .7rem; border-top: 1px solid var(--hairline); }
	section + section { border-top: 1px solid var(--border); padding-top: 1.3rem; }
	h3 {
		font: 690 1.35rem/1.2 var(--font-display);
		letter-spacing: -.025em;
		gap: .5rem;
	}
	h3 :global(svg) { width: 1.15rem; height: 1.15rem; }
	section > p { color: var(--muted-foreground); line-height: 1.55; margin-top: -.42rem; }
	.link-row {
		display: flex;
		align-items: center;
		gap: .75rem;
	}
	.link-row > :global(svg) { width: 1.15rem; height: 1.15rem; flex: none; }
	.link-row strong { font-weight: 640; }
	.link-row p { color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
	.link-row :global(button) { min-width: 6rem; }
	.safety {
		display: flex;
		align-items: flex-start;
		gap: .55rem;
		padding: .85rem;
		font-size: .8125rem;
		line-height: 1.5;
		color: var(--muted-foreground);
		background: var(--muted);
		border-radius: .625rem;
	}
	.safety :global(svg) { margin-top: .06rem; width: 1rem; height: 1rem; flex: none; color: var(--foreground); }
	.safety strong { font-weight: 630; color: var(--foreground); }
	.file-actions button {
		width: 100%;
		gap: .75rem;
		padding: .75rem .5rem;
		text-align: left;
		color: var(--muted-foreground);
		transition: background .18s;
	}
	.file-actions button + button { border-top: 1px solid var(--hairline); }
	.file-actions button > span { flex: 1; min-width: 0; }
	.file-actions button > span span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .8125rem; }
	.file-actions strong { color: var(--foreground); font-size: .9375rem; font-weight: 600; }
	.file-actions :global(svg) { width: 1.125rem; height: 1.125rem; transition: translate .16s; }
	.file-actions :global(svg:first-child) { color: var(--foreground); }
	.file-actions button:disabled { opacity: .55; }
	@container sheet (width < 28rem) {
		.share-actions :global(button > svg:not([role=status])) { display: none; }
		.library-tools :global(.search-hint) { display: none; }
		.build { padding-right: .15rem; }
		.open-build, .sharing-for { padding-inline-start: .625rem; gap: .55rem; }
		.open-build { padding-right: .15rem; }
		.portrait { width: 2.1rem; height: 2.1rem; }
		.name { font-size: 1.06rem; }
		.details { font-size: .75rem; }
	}
	@container sheet (width < 22rem) {
		.current { padding: .13rem .3rem; }
		.current :global(svg), .library :global([data-slot=tabs-trigger] svg) { display: none; }
		.library-tools { gap: .45rem; }
		.library-tools :global([data-slot=button]) { padding-inline: .65rem; }
	}
</style>
