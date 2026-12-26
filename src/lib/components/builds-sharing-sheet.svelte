<svelte:options runes={true} />

<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { MAX_LOCAL_BUILD_NAME_LENGTH } from '$lib/calculator/local-build-library.js';
	import AlertCircleIcon from '@lucide/svelte/icons/alert-circle';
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
	import LaptopIcon from '@lucide/svelte/icons/laptop';
	import LinkIcon from '@lucide/svelte/icons/link';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PinIcon from '@lucide/svelte/icons/pin';
	import PinOffIcon from '@lucide/svelte/icons/pin-off';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import SearchIcon from '@lucide/svelte/icons/search';
	import Share2Icon from '@lucide/svelte/icons/share-2';
	import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import UploadIcon from '@lucide/svelte/icons/upload';
	import XIcon from '@lucide/svelte/icons/x';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Empty from '$lib/components/ui/empty/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import * as InputGroup from '$lib/components/ui/input-group/index.js';
	import { Separator } from '$lib/components/ui/separator/index.js';
	import * as Sheet from '$lib/components/ui/sheet/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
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

	type CopyTarget = 'snapshot' | 'view' | 'edit' | 'recovery';
	type Confirmation =
		| { kind: 'delete-build' | 'reset-build'; build: BuildSummary }
		| { kind: 'pin' | 'unpin' | 'rotate' | 'stop'; share: LiveShareSummary };

	let {
		open = $bindable(false),
		recoveryDialogOpen = $bindable(false),
		activeTab = $bindable<BuildsSharingTab>('drafts'),
		builds = [],
		activeBuildId = null,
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

	let newBuildName = $state('');
	let draftQuery = $state('');
	let draftSearch = $state<HTMLInputElement | null>(null);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	let snapshotVersion = $state<string | null>(null);
	let renamingBuildId: string | null = $state(null);
	let renameValue = $state('');
	let restorePhrase = $state('');
	let restoreAttempted = $state(false);
	let localPendingAction: BuildsSharingAction | null = $state(null);
	let localError: string | null = $state(null);
	let copiedTarget: CopyTarget | null = $state(null);
	let confirmation: Confirmation | null = $state(null);
	let confirmationOpen = $state(false);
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
	const visibleBuilds = $derived.by(() => {
		const query = draftQuery.trim().toLowerCase();
		return builds
			.filter((build) => build.name.toLowerCase().includes(query))
			.sort((a, b) => Number(b.id === activeBuildId) - Number(a.id === activeBuildId));
	});
	onDestroy(() => clearTimeout(copyTimer));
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

	async function createBuild() {
		const name = newBuildName.trim();
		if (!name || !onCreateBuild || isAnyActionWorking()) return;
		await runAction('create-build', () => onCreateBuild?.(name));
		if (!localError) {
			newBuildName = '';
			draftQuery = '';
			cancelRename();
		}
	}

	async function selectBuild(id: string) {
		if (!onSelectBuild || isAnyActionWorking()) return;
		await runAction('select-build', () => onSelectBuild?.(id));
		if (!localError && !error) {
			clearSheetState();
			open = false;
		}
	}

	function clearSheetState() {
		cancelRename();
		draftQuery = '';
		localError = null;
		copiedTarget = null;
		restorePhrase = '';
		restoreAttempted = false;
	}

	async function beginRename(build: BuildSummary) {
		renamingBuildId = build.id;
		renameValue = build.name;
		await tick();
		const input = document.getElementById(`${componentId}-rename-${build.id}`);
		if (input instanceof HTMLInputElement) {
			input.focus();
			input.select();
		}
	}

	function cancelRename() {
		renamingBuildId = null;
		renameValue = '';
	}

	async function saveRename(build: BuildSummary) {
		if (isAnyActionWorking()) return;
		const name = renameValue.trim();
		if (!name) return;
		if (name === build.name) {
			cancelRename();
			return;
		}
		await runAction('rename-build', () => onRenameBuild?.(build.id, name));
		if (!localError) cancelRename();
	}

	async function createSnapshot() {
		const version = buildVersion;
		copiedTarget = null;
		const link = await runAction('create-snapshot', onCreateSnapshot);
		if (!localError) snapshotVersion = version;
		if (link) await copyText(link, 'snapshot');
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

	async function copyText(value: string, target: CopyTarget) {
		try {
			await navigator.clipboard.writeText(value);
			clearTimeout(copyTimer);
			copiedTarget = target;
			copyTimer = setTimeout(() => (copiedTarget = null), 2200);
			localError = null;
		} catch {
			localError = target === 'recovery'
				? 'Clipboard access was blocked. Write down the words in order.'
				: 'Clipboard access was blocked. Select the link and copy it manually.';
		}
	}

	function openConfirmation(nextConfirmation: Confirmation) {
		confirmation = nextConfirmation;
		confirmationOpen = true;
	}

	async function confirmAction() {
		if (!confirmation) return;
		const selected = confirmation;
		confirmationOpen = false;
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
		confirmation = null;
	}

	function getConfirmationCopy(current: Confirmation | null) {
		if (!current) {
			return { title: '', description: '', action: '', destructive: false };
		}
		if (current.kind === 'delete-build') {
			return {
				title: `Delete “${current.build.name}”?`,
				description:
					'This permanently removes the draft from this browser. Existing live links and snapshots will still work.',
				action: 'Delete draft',
				destructive: true
			};
		}
		if (current.kind === 'reset-build') {
			return {
				title: `Reset “${current.build.name}”?`,
				description: 'All stats, buffs and settings in this draft will return to their defaults.',
				action: 'Reset draft',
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
			return {
				title: 'Unpin this live link?',
				description: 'The link will expire 30 days after the last saved edit.',
				action: 'Unpin link',
				destructive: false
			};
		}
		if (current.kind === 'rotate') {
			if (!current.share.editUrl) {
				return {
					title: 'Create a new edit link?',
					description:
						'Anyone with the new link can edit. Previous edit links and access will stop working.',
					action: 'Create edit link',
					destructive: false
				};
			}
			return {
				title: 'Replace the edit link?',
				description:
					'Anyone using the old edit link will lose edit access. The view link will stay the same.',
				action: 'Replace edit link',
				destructive: false
			};
		}
		return {
			title: 'Stop sharing this build?',
			description:
				'The view and edit links will stop working. You can share your local draft again later.',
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

	function handleTextSubmit(event: KeyboardEvent, submit: () => void) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		submit();
	}
</script>

{#snippet linkField(target: Exclude<CopyTarget, 'recovery'>, label: string, url: string, hint?: string)}
	<Field.Field class="gap-2">
		<Field.Label for={`${componentId}-${target}-link`}>{label}</Field.Label>
		<InputGroup.Root>
			<InputGroup.Input
				id={`${componentId}-${target}-link`}
				value={url}
				readonly
				onfocus={(event) => event.currentTarget.select()}
			/>
			<InputGroup.Addon align="inline-end">
				<InputGroup.Button
					size="sm"
					variant="secondary"
					aria-label={`Copy ${target} link`}
					onclick={() => copyText(url, target)}
				>
					{#if copiedTarget === target}
						<CheckIcon data-icon="inline-start" /> Copied
					{:else}
						<CopyIcon data-icon="inline-start" /> Copy
					{/if}
				</InputGroup.Button>
			</InputGroup.Addon>
		</InputGroup.Root>
		{#if hint}<Field.Description>{hint}</Field.Description>{/if}
	</Field.Field>
{/snippet}

<Sheet.Root bind:open onOpenChange={(next) => { if (!next) clearSheetState(); }}>
	<Sheet.Content side="right" class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
		<Sheet.Header class="shrink-0 pr-14 pb-4 max-sm:p-4 max-sm:pr-14">
			<Sheet.Title>Builds &amp; sharing</Sheet.Title>
			<Sheet.Description class="flex items-center gap-1.5" role="status">
				{#if activeTab === 'share' && mode === 'device' && currentBuild}
					<span class="truncate" title={currentBuild.name}>{currentBuild.name}</span>
				{:else}
					{#if effectiveStatus.kind === 'creating' || effectiveStatus.kind === 'syncing'}
						<Spinner />
					{:else if effectiveStatus.kind === 'saved' || effectiveStatus.kind === 'synced'}
						<CheckIcon class="size-4 text-primary" />
					{:else}
						<CloudIcon class="size-4" />
					{/if}
					{effectiveStatus.label ?? statusLabel(effectiveStatus.kind)}
				{/if}
			</Sheet.Description>
		</Sheet.Header>

		<div class="library flex min-h-0 flex-1 flex-col gap-4">
			<span class="sr-only" role="status">
				{#if copiedTarget && copiedTarget !== 'recovery'}Copied {copiedTarget} link{/if}
			</span>
			{#if error || localError || effectiveStatus.detail || effectiveStatus.kind === 'error'}
				<Alert.Root class="mx-4 max-h-[25dvh] w-auto shrink-0 overflow-y-auto sm:mx-6" variant={error || localError || effectiveStatus.kind === 'error' ? 'destructive' : 'default'}>
					<AlertCircleIcon />
					<Alert.Title>{effectiveStatus.kind === 'error' ? 'Couldn’t sync' : 'Build status'}</Alert.Title>
					<Alert.Description>
						{error ?? localError ?? effectiveStatus.detail ?? 'Your changes remain on this device. Try syncing again.'}
					</Alert.Description>
					{#if effectiveStatus.kind === 'error' && onRetry}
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

			<Tabs.Root bind:value={activeTab} class="min-h-0 flex-1 gap-0">
				<Tabs.List class="mx-4 grid w-auto shrink-0 grid-cols-3 sm:mx-6" aria-label="Build tools">
					<Tabs.Trigger value="drafts">
						<FolderIcon data-icon="inline-start" />
						Drafts
					</Tabs.Trigger>
					<Tabs.Trigger value="share">
						<Share2Icon data-icon="inline-start" />
						Share
					</Tabs.Trigger>
					<Tabs.Trigger value="backup">
						<ArchiveIcon data-icon="inline-start" />
						Backup
					</Tabs.Trigger>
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

						<Field.Field class="gap-2">
							<Field.Label for={`${componentId}-new-build`}>New draft</Field.Label>
							<InputGroup.Root>
								<InputGroup.Input
									id={`${componentId}-new-build`}
									placeholder="Name your build"
									maxlength={MAX_LOCAL_BUILD_NAME_LENGTH}
									bind:value={newBuildName}
									onkeydown={(event) => handleTextSubmit(event, createBuild)}
								/>
								<InputGroup.Addon align="inline-end">
									<InputGroup.Button
										variant="default"
										size="sm"
										disabled={!newBuildName.trim() || !onCreateBuild || isAnyActionWorking()}
										onclick={createBuild}
									>
										{#if isWorking('create-build')}<Spinner data-icon="inline-start" />{:else}<PlusIcon data-icon="inline-start" />{/if}
										Create
									</InputGroup.Button>
								</InputGroup.Addon>
							</InputGroup.Root>
							<Field.Description>Drafts save automatically in this browser.</Field.Description>
						</Field.Field>

						<Separator />
						<div class="flex flex-col gap-3">
							<div class="flex items-center justify-between gap-3">
								<h3 class="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
									My drafts <Badge variant="secondary">{builds.length}</Badge>
								</h3>
								{#if onImportBackup}
									<Button variant="ghost" size="sm" disabled={isAnyActionWorking()} onclick={() => runAction('import-backup', onImportBackup)}>
										<UploadIcon data-icon="inline-start" />
										Import backup
									</Button>
								{/if}
							</div>
							{#if builds.length > 5 || draftQuery}
								<InputGroup.Root>
									<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
									<InputGroup.Input
										aria-label="Search drafts"
										placeholder="Search drafts"
										autocomplete="off"
										bind:ref={draftSearch}
										bind:value={draftQuery}
									/>
									{#if draftQuery}
										<InputGroup.Addon align="inline-end">
											<InputGroup.Button
												size="icon-sm"
												aria-label="Clear search"
												onclick={() => {
													draftQuery = '';
													draftSearch?.focus();
												}}
											>
												<XIcon />
											</InputGroup.Button>
										</InputGroup.Addon>
									{/if}
								</InputGroup.Root>
							{/if}

							{#each visibleBuilds as build (build.id)}
								{@const current = build.id === activeBuildId}
								<Card.Root size="sm" data-current={current}>
									<Card.Header>
										<Card.Title class="truncate" title={build.name}>{build.name}</Card.Title>
										<Card.Description class="col-span-2">
											Edited {formatTimestamp(build.updatedAt)}
										</Card.Description>
										<Card.Action class="row-span-1">
											{#if current}
												<Badge variant="secondary"><CheckIcon /> Current</Badge>
											{:else if onSelectBuild}
												<Button
													size="sm"
													variant="outline"
													aria-label={`Open ${build.name}`}
													disabled={isAnyActionWorking()}
													onclick={() => selectBuild(build.id)}
												>
													Open
												</Button>
											{/if}
										</Card.Action>
										{#if build.hasLiveShare}
											<div class="col-span-2 flex flex-wrap gap-1">
												<Badge variant="outline"><CloudIcon /> Live</Badge>
												{#if build.liveSharePinned}<Badge variant="outline"><PinIcon /> Pinned</Badge>{/if}
											</div>
										{/if}
									</Card.Header>

									{#if renamingBuildId === build.id}
										<Card.Content>
											<Field.Field>
												<Field.Label class="sr-only" for={`${componentId}-rename-${build.id}`}>Rename {build.name}</Field.Label>
												<InputGroup.Root>
													<InputGroup.Input
														id={`${componentId}-rename-${build.id}`}
														maxlength={MAX_LOCAL_BUILD_NAME_LENGTH}
														bind:value={renameValue}
														onkeydown={(event) => {
															if (event.key === 'Escape') {
																event.stopPropagation();
																cancelRename();
															} else {
																handleTextSubmit(event, () => saveRename(build));
															}
														}}
													/>
													<InputGroup.Addon align="inline-end">
														<InputGroup.Button size="sm" onclick={cancelRename}>Cancel</InputGroup.Button>
														<InputGroup.Button
															variant="default"
															size="sm"
															disabled={!renameValue.trim() || isAnyActionWorking()}
															onclick={() => saveRename(build)}
														>
															{#if isWorking('rename-build')}<Spinner data-icon="inline-start" />{/if}
															Save
														</InputGroup.Button>
													</InputGroup.Addon>
												</InputGroup.Root>
											</Field.Field>
										</Card.Content>
									{:else}
										<Card.Footer class="flex-wrap gap-1">
											{#if onRenameBuild}
												<Button variant="ghost" size="sm" disabled={isAnyActionWorking()} onclick={() => beginRename(build)}>
													<PencilIcon data-icon="inline-start" />
													Rename
												</Button>
											{/if}
											{#if onDuplicateBuild}
												<Button variant="ghost" size="sm" disabled={isAnyActionWorking()} onclick={() => runAction('duplicate-build', () => onDuplicateBuild?.(build.id))}>
													<CopyIcon data-icon="inline-start" />
													Duplicate
												</Button>
											{/if}
											<div class="ml-auto flex gap-1">
												{#if current && onResetBuild}
													<Button variant="ghost" size="icon-sm" title="Reset draft" aria-label={`Reset ${build.name}`} disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'reset-build', build })}>
														<RotateCwIcon />
													</Button>
												{/if}
												{#if onDeleteBuild}
													<Button variant="ghost" size="icon-sm" title="Delete draft" aria-label={`Delete ${build.name}`} disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'delete-build', build })}>
														<Trash2Icon />
													</Button>
												{/if}
											</div>
										</Card.Footer>
									{/if}
								</Card.Root>
							{:else}
								<Empty.Root class="border">
									<Empty.Header>
										<Empty.Media variant="icon"><FolderIcon /></Empty.Media>
										<Empty.Title>{draftQuery ? 'No matching drafts' : 'No drafts yet'}</Empty.Title>
										<Empty.Description>
											{draftQuery ? 'Try another name.' : 'Name your first draft above to save it here.'}
										</Empty.Description>
									</Empty.Header>
								</Empty.Root>
							{/each}
						</div>
					</div>
				</Tabs.Content>

				<Tabs.Content value="share" class="min-h-0 overflow-y-auto">
					<div class="flex flex-col gap-4 pb-2">
						<Card.Root size="sm">
							<Card.Header>
								<Card.Title>
									<span class="flex items-center gap-2"><LinkIcon class="size-4 text-primary" /> Snapshot</span>
								</Card.Title>
								<Card.Description>
									The link contains a permanent, read-only copy of this build. Nothing is saved on the server.
								</Card.Description>
							</Card.Header>
							{#if currentSnapshotUrl}
								<Card.Content>
									{@render linkField('snapshot', 'Snapshot link', currentSnapshotUrl)}
								</Card.Content>
							{/if}
							<Card.Footer>
								<Button variant={currentSnapshotUrl ? 'outline' : 'default'} disabled={!onCreateSnapshot || isAnyActionWorking()} onclick={createSnapshot}>
									{#if isWorking('create-snapshot')}<Spinner data-icon="inline-start" />{:else if currentSnapshotUrl}<RefreshCwIcon data-icon="inline-start" />{:else}<CopyIcon data-icon="inline-start" />{/if}
									{currentSnapshotUrl ? 'Refresh and copy link' : 'Copy snapshot link'}
								</Button>
							</Card.Footer>
						</Card.Root>

						{#if liveShare && liveShare.state !== 'stopped' && liveShare.state !== 'expired'}
							<Card.Root size="sm">
								<Card.Header>
									<Card.Title>
										<span class="flex items-center gap-2"><CloudIcon class="size-4 text-primary" /> Live link</span>
									</Card.Title>
									<Card.Action class="row-span-1">
										<Badge variant="secondary">{liveShare.access === 'viewer' ? 'View only' : 'Can edit'}</Badge>
									</Card.Action>
									<Card.Description class="col-span-2">
										{#if liveShare.pinned}
											Pinned · Active until you stop sharing.
										{:else}
											Expires 30 days after the last saved edit{#if liveShare.expiresAt}, on {formatTimestamp(liveShare.expiresAt)}{/if}.
										{/if}
									</Card.Description>
								</Card.Header>
								<Card.Content>
									<Field.Group class="gap-4">
										{@render linkField('view', 'View link', liveShare.viewUrl, 'Anyone with this link can follow edits.')}
										{#if liveShare.editUrl}
											{@render linkField('edit', 'Edit link', liveShare.editUrl, 'Anyone with this secret link can edit the build.')}
										{/if}
									</Field.Group>
								</Card.Content>

								{#if liveShare.access === 'owner'}
									<Card.Footer class="flex-wrap gap-2">
										{#if onPinLiveShare}
											<Button variant="outline" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: liveShare.pinned ? 'unpin' : 'pin', share: liveShare })}>
												{#if isWorking('pin-live-share')}<Spinner data-icon="inline-start" />{:else if liveShare.pinned}<PinOffIcon data-icon="inline-start" />{:else}<PinIcon data-icon="inline-start" />{/if}
												{liveShare.pinned ? 'Unpin' : 'Pin permanently'}
											</Button>
										{/if}
										{#if onRotateEditLink}
											<Button variant="outline" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'rotate', share: liveShare })}>
												{#if isWorking('rotate-edit-link')}<Spinner data-icon="inline-start" />{:else}<RefreshCwIcon data-icon="inline-start" />{/if}
												{liveShare.editUrl ? 'Replace edit link' : 'Create edit link'}
											</Button>
										{/if}
										{#if onStopLiveShare}
											<Button variant="destructive" size="sm" disabled={isAnyActionWorking()} onclick={() => openConfirmation({ kind: 'stop', share: liveShare })}>
												<Trash2Icon data-icon="inline-start" />
												Stop sharing
											</Button>
										{/if}
									</Card.Footer>
								{/if}
							</Card.Root>
						{:else}
							<Card.Root size="sm">
								<Card.Header>
									<Card.Title>
										<span class="flex items-center gap-2"><CloudIcon class="size-4 text-primary" /> Live link</span>
									</Card.Title>
									<Card.Description>
										Let friends follow or edit this build without an account. Unpinned links expire after 30 days without an edit.
									</Card.Description>
								</Card.Header>
								<Card.Footer>
									<Button variant="outline" disabled={!onCreateLiveShare || isAnyActionWorking()} onclick={() => runAction('create-live-share', onCreateLiveShare)}>
										{#if isWorking('create-live-share')}<Spinner data-icon="inline-start" />{:else}<CloudIcon data-icon="inline-start" />{/if}
										Create live link
									</Button>
								</Card.Footer>
							</Card.Root>
						{/if}

						<Alert.Root>
							<ShieldCheckIcon />
							<Alert.Title>Live builds are public</Alert.Title>
							<Alert.Description>
								People may find a live build even without the view link. Only send the edit link to people you trust.
							</Alert.Description>
						</Alert.Root>
					</div>
				</Tabs.Content>

				<Tabs.Content value="backup" class="min-h-0 overflow-y-auto">
					<div class="flex flex-col gap-4 pb-2">
						<Card.Root size="sm">
							<Card.Header>
								<Card.Title>
									<span class="flex items-center gap-2"><ArchiveIcon class="size-4 text-primary" /> Draft backups</span>
								</Card.Title>
								<Card.Description>
									Download this build or all drafts as JSON. Backups exclude live links and edit access.
									Importing a backup adds to your existing drafts.
								</Card.Description>
							</Card.Header>
							<Card.Footer class="flex-wrap gap-2">
								{#if onExportCurrent}
									<Button variant="outline" disabled={isAnyActionWorking()} onclick={() => runAction('export-current', onExportCurrent)}>
										{#if isWorking('export-current')}<Spinner data-icon="inline-start" />{:else}<DownloadIcon data-icon="inline-start" />{/if}
										Export build
									</Button>
								{/if}
								{#if onExportLibrary}
									<Button variant="outline" disabled={isAnyActionWorking()} onclick={() => runAction('export-library', onExportLibrary)}>
										{#if isWorking('export-library')}<Spinner data-icon="inline-start" />{:else}<ArchiveIcon data-icon="inline-start" />{/if}
										Export all drafts
									</Button>
								{/if}
								{#if onImportBackup}
									<Button disabled={isAnyActionWorking()} onclick={() => runAction('import-backup', onImportBackup)}>
										{#if isWorking('import-backup')}<Spinner data-icon="inline-start" />{:else}<UploadIcon data-icon="inline-start" />{/if}
										Import backup
									</Button>
								{/if}
							</Card.Footer>
						</Card.Root>

						<Card.Root size="sm">
							<Card.Header>
								<Card.Title>
									<span class="flex items-center gap-2"><FileKeyIcon class="size-4 text-primary" /> Live build recovery</span>
								</Card.Title>
								<Card.Description>
									Use your 24-word recovery phrase to manage your live builds on another device.
									Save it somewhere private.
								</Card.Description>
							</Card.Header>
							<Card.Content class="flex flex-col gap-4">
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
									<details class="group">
										<summary class="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md py-1 font-medium">
											Recover builds on this device
											<ChevronDownIcon class="size-4 shrink-0 transition-transform group-open:rotate-180" />
										</summary>
										<form class="mt-4" onsubmit={(event) => { event.preventDefault(); restoreIdentity(); }}>
											<Field.Group>
												<Field.Field data-invalid={restoreInvalid || undefined}>
													<div class="flex items-center justify-between gap-3">
														<Field.Label for={`${componentId}-recovery-phrase`}>Recovery phrase</Field.Label>
														<span class="text-xs text-muted-foreground tabular-nums">{restoreWordCount} / 24 words</span>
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

								{#if onRefreshRecoveredLiveShares || recoveredLiveSharesStatus !== 'idle'}
									<Separator />
									<div class="flex items-start justify-between gap-3">
										<div class="flex min-w-0 flex-col gap-1">
											<h3 class="font-medium">Your live builds</h3>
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
										<Empty.Root class="border">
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
										<Empty.Root class="border">
											<Empty.Header>
												<Empty.Media variant="icon"><CloudIcon /></Empty.Media>
												<Empty.Title>No active live shares</Empty.Title>
												<Empty.Description>
													New live builds appear here. Expired and stopped links disappear, and your drafts stay on this device.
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
												<Card.Root size="sm">
													<Card.Header>
														<Card.Title class="truncate" title={share.title}>{share.title}</Card.Title>
														<Card.Description class="col-span-2">
															Edited {formatTimestamp(share.lastEditedAt)} · revision {share.revision}
															{#if !share.pinned && share.expiresAt}<br />Expires {formatTimestamp(share.expiresAt)}{/if}
														</Card.Description>
														<Card.Action class="row-span-1">
															<div class="flex flex-wrap justify-end gap-1">
																{#if share.attached}<Badge variant="secondary">On this device</Badge>{/if}
																{#if share.pinned}<Badge variant="outline">Pinned</Badge>{/if}
															</div>
														</Card.Action>
													</Card.Header>
													<Card.Footer>
														<Button
															size="sm"
															disabled={!onAttachRecoveredLiveShare || isAnyActionWorking()}
															onclick={() => attachRecoveredLiveShare(share)}
														>
															{#if isWorking('attach-recovered-share') && attachingRecoveredSlug === share.publicSlug}<Spinner data-icon="inline-start" />{:else}<LaptopIcon data-icon="inline-start" />{/if}
															{share.attached ? 'Open device draft' : 'Attach to this device'}
														</Button>
													</Card.Footer>
												</Card.Root>
											{/each}
										</div>
									{/if}
								{/if}
							</Card.Content>
						</Card.Root>
					</div>
				</Tabs.Content>
			</Tabs.Root>
		</div>
	</Sheet.Content>
</Sheet.Root>

<AlertDialog.Root bind:open={confirmationOpen}>
	<AlertDialog.Content class="max-h-[calc(100dvh-2rem)] overflow-y-auto wrap-anywhere">
		<AlertDialog.Header>
			<AlertDialog.Title>{confirmationCopy.title}</AlertDialog.Title>
			<AlertDialog.Description>{confirmationCopy.description}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action variant={confirmationCopy.destructive ? 'destructive' : 'default'} onclick={confirmAction}>
				{confirmationCopy.action}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<Dialog.Root bind:open={recoveryDialogOpen}>
	<Dialog.Content class="max-h-[calc(100dvh-2rem)] overflow-y-auto max-sm:p-4 sm:max-w-lg">
		<Dialog.Header class="pr-10">
			<Dialog.Title>Recovery phrase</Dialog.Title>
			<Dialog.Description>
				Enter these words in order on another device to recover your active live builds. Local drafts stay on this device.
			</Dialog.Description>
		</Dialog.Header>
		{#if recoveryWords.length > 0}
			<div class="grid grid-cols-2 gap-2 rounded-lg bg-muted p-2 sm:grid-cols-3 sm:p-4">
				{#each recoveryWords as word, index (`${index}-${word}`)}
					<div class="flex min-w-0 items-baseline gap-2 rounded-md bg-background px-2 py-1.5">
						<span class="text-muted-foreground text-xs tabular-nums">{index + 1}.</span>
						<span class="font-mono text-sm wrap-anywhere">{word}</span>
					</div>
				{/each}
			</div>
			<Alert.Root>
				<ShieldCheckIcon />
				<Alert.Title>Treat it like a password</Alert.Title>
				<Alert.Description>Store it offline. Never paste it into a build or send it with a share link.</Alert.Description>
			</Alert.Root>
		{/if}
		{#if localError}
			<Alert.Root variant="destructive">
				<AlertCircleIcon />
				<Alert.Description>{localError}</Alert.Description>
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
	.library {
		--inset: 1.5rem;
	}
	.library :global([data-slot='tabs-list']) {
		height: auto;
		padding: 1rem 0;
		border-top: 2px solid var(--foreground);
		border-bottom: 1px solid var(--border);
		border-radius: 0;
		gap: .5rem;
		background: transparent;
	}
	.library :global([data-slot='tabs-trigger']) {
		min-height: 2.25rem;
		color: var(--muted-foreground);
		border-radius: .5rem;
		font-weight: 600;
	}
	.library :global([data-slot='tabs-trigger']:hover) {
		background: var(--secondary);
		color: var(--secondary-foreground);
	}
	.library :global([data-slot='tabs-trigger'][data-state='active']) {
		background: var(--primary);
		color: var(--primary-foreground);
		box-shadow: none;
	}
	.library :global([data-slot='tabs-content']) {
		padding: var(--inset) var(--inset) max(var(--inset), env(safe-area-inset-bottom));
		overscroll-behavior: contain;
	}
	.library :global([data-slot='card']) {
		--card-spacing: 0;
		border-radius: 0;
		background: transparent;
		padding-block: 0 1.25rem;
		border-bottom: 1px solid var(--border);
		box-shadow: none;
		gap: 1rem;
	}
	.library :global([data-slot='card'][data-current]) {
		--card-spacing: 1rem;
		padding-block: 1rem;
		gap: .75rem;
	}
	.library :global([data-slot='card'][data-current='true']) {
		background: var(--highlight);
		box-shadow: inset 3px 0 var(--ring);
	}
	.library :global([data-current='true'] [data-slot='card-action'] [data-slot='badge']) {
		background: var(--pocket);
		color: var(--pocket-ink);
		border-radius: .375rem;
	}
	.library :global([data-slot='card-header']) {
		align-items: center;
	}
	.library :global([data-slot='card-title']) {
		font-family: var(--font-display);
		font-size: 1.2rem;
		font-weight: 680;
		letter-spacing: -.025em;
		line-height: 1.3;
	}
	.library :global([data-slot='card-description']) {
		line-height: 1.55;
	}
	.library :global([data-slot='card-action']) {
		align-self: center;
	}
	.library :global([data-slot='input-group']) {
		height: 2.875rem;
		border-radius: .625rem;
		border-color: var(--input);
		background: var(--card);
	}
	.library :global([data-slot='input-group-control'][readonly]) {
		font-family: var(--font-mono);
		letter-spacing: -.03em;
	}
	.library :global([data-slot='input-group']:focus-within) {
		border-color: var(--ring);
	}
	.library :global([data-slot='input-group-addon'][data-align='inline-end']) {
		padding-inline-end: 0.4rem;
		margin-inline-end: 0;
		gap: .125rem;
	}
	.library :global([data-slot='input-group-addon'] [data-slot='button']) {
		border-radius: .55rem;
	}
	@media (max-width: 39.99rem) {
		.library {
			--inset: 1rem;
		}
		.library :global([data-slot='tabs-list']) {
			padding-block: .75rem;
			gap: .25rem;
		}
		.library :global([data-slot='tabs-trigger']) {
			padding-inline: .25rem;
			gap: .375rem;
		}
		.library :global([data-slot='card'][data-current] [data-slot='card-footer']) {
			padding-inline: .5rem;
		}
	}
	@media (max-width: 22rem) {
		.library :global([data-slot='tabs-trigger'] svg),
		.library :global([data-slot='card-footer'] [data-icon='inline-start']) {
			display: none;
		}
	}
</style>
