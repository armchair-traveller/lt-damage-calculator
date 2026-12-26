<svelte:options runes={true} />

<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import CalculatorIcon from '@lucide/svelte/icons/calculator';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import KeyboardIcon from '@lucide/svelte/icons/keyboard';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import UmbrellaIcon from '@lucide/svelte/icons/umbrella';
	import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
	import FoldersIcon from '@lucide/svelte/icons/folders';
	import SearchIcon from '@lucide/svelte/icons/search';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import mascot from '#lib/assets/mascot.png';
	import { damageView, statNames, exampleBuild, compactDamage } from '#lib/calculator/damage-view.js';
	import { DropdownMenu as Menu, Select } from 'bits-ui';
	import PocketMenu from '#lib/components/pocket-menu.svelte';
	import PreferencesSheet from '#lib/components/preferences-sheet.svelte';
	import TipsSheet from '#lib/components/tips-sheet.svelte';
	import GearSheet from '#lib/components/gear-sheet.svelte';
	import StatsSheet from '#lib/components/stats-sheet.svelte';
	import PocketHeader from '#lib/components/pocket-header.svelte';
	import ValuesSheet from '#lib/components/values-sheet.svelte';
	import DamageReport from '#lib/components/damage-report.svelte';
	import ChangeGem from '#lib/components/change-gem.svelte';
	import StatEditBar from '#lib/components/stat-edit-bar.svelte';
	import { neighborId, statInputId, statMatches, type StatField } from '#lib/calculator/stat-editor.js';
	import { MediaQuery } from 'svelte/reactivity';
	import { onMount, tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import SwordsIcon from '@lucide/svelte/icons/swords';
	import Share2Icon from '@lucide/svelte/icons/share-2';
	import CrownIcon from '@lucide/svelte/icons/crown';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import InfoIcon from '@lucide/svelte/icons/info';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
	import ArrowLeftRightIcon from '@lucide/svelte/icons/arrow-left-right';
	import AlertTriangleIcon from '@lucide/svelte/icons/triangle-exclamation-point';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import EraserIcon from '@lucide/svelte/icons/eraser';
	import GitForkIcon from '@lucide/svelte/icons/git-fork';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import WifiOffIcon from '@lucide/svelte/icons/wifi-off';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import ScaleIcon from '@lucide/svelte/icons/scale';
	import SlidersHorizontalIcon from '@lucide/svelte/icons/sliders-horizontal';
	import TargetIcon from '@lucide/svelte/icons/target';
	import UsersIcon from '@lucide/svelte/icons/users';
	import XIcon from '@lucide/svelte/icons/x';
	import { getClassArt } from '#lib/calculator/class-art.js';
	import { formatDisplayIncrease, type ComparisonSide } from '#lib/calculator/comparison-view.js';
	import {
		buildWorkbenchCellImpacts,
		buildWorkbenchImpactRows,
		cellImpactId,
		cleanNumericText,
		INPUT_EPSILON,
		isNonZeroValue,
		panelHasEnteredValues,
		panelHasMeaningfulChanges,
		type WorkbenchCellImpact,
		type WorkbenchImpactRow,
		type WorkbenchPanelId
	} from '#lib/calculator/workbench-impact.js';
	import {
		findFirstEmptyChangeTarget,
		LT_GEAR_FRAGMENT_PARAM,
		mergeGearComparisonCandidate,
		parseGearComparisonFragment,
		type ChangeTarget,
		type GearComparisonCandidate
	} from '#lib/calculator/gear-comparison-import.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import BuildsSharingSheet from '#lib/components/builds-sharing-sheet.svelte';
	import type {
		BuildsSharingMode,
		BuildsSharingTab,
		BuildsSharingStatus,
		BuildSummary,
		LiveShareSummary,
		RecoveredLiveShareSummary,
		RecoveredLiveSharesStatus
	} from '#lib/components/builds-sharing.js';
	import ClassPortrait from '#lib/components/class-portrait.svelte';
	import BuffsSheet from '#lib/components/buffs-sheet.svelte';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import ScreenshotImportSheet from '#lib/components/screenshot-import-sheet.svelte';
	import ThemeToggle from '#lib/components/theme-toggle.svelte';
	import { getJazzAuthContext } from '#lib/jazz-auth-context.js';
	import {
		addLocalBuild,
		attachRecoveredLiveShare as attachRecoveredLiveShareToLibrary,
		createLocalBuildLibrary,
		deleteLocalBuild,
		duplicateLocalBuild,
		getActiveLocalBuild,
		loadLocalBuildLibrary,
		mergeLocalBuildBackup,
		LOCAL_BUILD_LIBRARY_KEY,
		MAX_LOCAL_BUILD_NAME_LENGTH,
		parseLegacyCalculatorStateBackup,
		parseLocalBuildLibrary,
		renameLocalBuild,
		resetLocalBuild,
		saveLocalBuildLibrary,
		serializeLocalBuildBackup,
		setActiveLocalBuild,
		updateLocalBuildLiveShare,
		updateLocalBuildState,
		type LocalBuild,
		type LocalBuildLibrary
	} from '#lib/calculator/local-build-library.js';
	import {
		createSnapshotEnvelope,
		decodeSnapshotHash,
		encodeSnapshotHash,
		isSnapshotHash,
		readSnapshotFrozenSummary,
		type SnapshotCompatibility,
		type SnapshotEnvelopeV1
	} from '#lib/calculator/snapshot-codec.js';
	import {
		buildLiveBuildChanges,
		createLiveBuild,
		fetchLiveBuild,
		listLiveBuilds,
		LiveBuildApiError,
		mergeLiveBuildContent,
		needsLiveRefresh,
		sameLiveContent,
		patchLiveBuild,
		redeemLiveBuildEdit,
		rotateLiveBuildEditLink,
		setLiveBuildPinned,
		stopLiveBuild
	} from '#lib/live-builds/client.js';
	import type { LiveBuildContent, LiveBuildListItem, LiveBuildMetadata, LiveBuildResource } from '#lib/live-builds/contracts.js';
	import {
		collaborationTargetLabel,
		collaborationTargetPanel,
		collaborationTargetSurface,
		parameterCollaborationTarget,
		parseCollaborationTarget,
		statCollaborationTarget,
		type CollaborationParameterKey,
		type CollaborationParticipant,
		type CollaborationTarget
	} from '#lib/live-builds/collaboration.js';
	import {
		applyClassPreset,
		applyQuickPreset,
		calculateDashboard,
		CLASS_PRESETS,
		clearUiStats,
		createDefaultState,
		matchClassPreset,
		isTargetKey,
		normalizeState,
		PERCENTLESS_STATS,
		QUICK_FACTOR_PRESETS,
		serializeState,
		STAT_KEYS,
		TARGETS,
		type CalculatorState,
		type SelectedBuffs,
		type StatKey,
		type UiStats
	} from '#lib/calculator/model.js';

	const RECOVERY_ACK_KEY = 'ltdc:jazz-recovery-ack:v1';
	const RECOVERY_CONTINUATION_KEY = 'ltdc:jazz-recovery-continuation:v1';
	const statInputFormatter = new Intl.NumberFormat('en-US', {
		maximumFractionDigits: 5
	});

	const STAT_GROUPS = [
		{
			label: 'Core stats',
			keys: ['strength', 'attack', 'critical', 'minimum', 'maximum', 'static']
		},
		{
			label: 'Enemy damage',
			keys: ['normalAdded', 'bossAdded', 'normalAmp', 'bossAmp']
		},
		{
			label: 'Modifiers',
			keys: ['ratio', 'back', 'melee', 'abnormal']
		}
	] satisfies Array<{ label: string; keys: StatKey[] }>;

	type WorkbenchInputState = {
		displayValue: string;
		draftValue: string;
		filled: boolean;
		focused: boolean;
		hasContent: boolean;
		invalid: boolean;
		showDisplayOverlay: boolean;
		showPercentSuffix: boolean;
	};

	let calculator: CalculatorState = $state(createDefaultState());
	let resetOpen = $state(false);
	let titleAction = $state<'rename' | 'new' | null>(null);
	let newTitle = $state('');
	const panels = $derived([
		{ id: 'base', label: 'Base', stats: calculator.stats },
		{ id: 'a', label: 'Change A', stats: calculator.statsA },
		{ id: 'b', label: 'Change B', stats: calculator.statsB }
	] as const);
	const factors = [
		{ key: 'fF', label: 'Final %', id: 'ff', target: 'final-factor' },
		{ key: 'sF', label: 'Stat %', id: 'sf', target: 'stats-factor' },
		{ key: 'aF', label: 'Skill', id: 'af', target: 'skill-factor' }
	] as const;

	function selectBuildsTab(tab: BuildsSharingTab) {
		buildsSharingTab = tab;
		if (tab === 'backup' && recoveredLiveSharesStatus === 'idle') {
			void refreshRecoveredLiveShares();
		}
	}

	function openBuilds(tab: BuildsSharingTab) {
		clearBackupStatus();
		selectBuildsTab(tab);
		buildsSharingOpen = true;
	}

	async function startTitleEdit(action: 'rename' | 'new') {
		newTitle = action === 'new' ? 'Untitled build' : displayedBuildTitle;
		titleAction = action;
		await tick();
		document.querySelector<HTMLInputElement>('#build-name')?.select();
	}

	async function finishTitleEdit(save = true) {
		if (save && !readOnlyWorkspace && newTitle.trim()) {
			if (titleAction === 'new') createDeviceBuild(newTitle);
			else if (titleAction === 'rename') renameDeviceBuild(localLibrary.activeBuildId, newTitle);
		}
		titleAction = null;
		await tick();
		document.getElementById('build-actions')?.focus();
	}

	let hydrated = $state(false);
	let classPresetOpen = $state(false);
	let classPresetTrigger: HTMLButtonElement | null = null;
	let classPresetStatus = $state('');
	let buffsOpen = $state(false);
	let equivalenceOpen = $state(false);
	let auditOpen = $state(false);
	let buildsSharingOpen = $state(false);
	let buildsSharingTab = $state<BuildsSharingTab>('drafts');
	let recoveryDialogOpen = $state(false);
	let editLinkConfirmOpen = $state(false);
	let screenshotImportOpen = $state(false);
	let gearImportOpen = $state(false);
	let localLibrary = $state.raw<LocalBuildLibrary>(createLocalBuildLibrary());
	let workspaceMode = $state<BuildsSharingMode>('device');
	let liveBuild = $state.raw<LiveBuildResource | null>(null);
	let liveRefreshInFlight: Promise<void> | null = null;
	let observedMetadata: LiveBuildMetadata | null = null;
	let resetLiveRoom: (() => void) | undefined;
	let liveUpdatesPaused = $state(false);
	let acceptingEdit = $state(false);
	let editLinkError = $state<string | null>(null);
	let liveSlug = $state('');
	let liveLocalBuildId = $state<string | null>(null);
	let pendingEditSecret = '';
	let currentEditSecret = $state<string | null>(null);
	let snapshotEnvelope = $state.raw<SnapshotEnvelopeV1 | null>(null);
	let snapshotCompatibility = $state.raw<SnapshotCompatibility | null>(null);
	let snapshotInputsLoaded = $state(false);
	let snapshotUrl = $state<string | null>(null);
	let recoveryPhrase = $state<string | null>(null);
	let recoveredLiveBuilds = $state.raw<LiveBuildListItem[]>([]);
	let recoveredLiveSharesStatus = $state<RecoveredLiveSharesStatus>('idle');
	let recoveredLiveSharesError = $state<string | null>(null);
	let storageError = $state<string | null>(null);
	let storageErrorDismissed = $state(false);
	let sharingError = $state<string | null>(null);
	let liveSyncState = $state<'idle' | 'loading' | 'syncing' | 'synced' | 'offline' | 'error'>('idle');
	let conflictRemoteBuild = $state.raw<LiveBuildResource | null>(null);
	const liveConflict = $derived(conflictRemoteBuild !== null);
	let backupNotice = $state('');
	let backupError = $state<string | null>(null);
	let backupTimer: ReturnType<typeof setTimeout>;
	let backupInput: HTMLInputElement | null = null;
	let lastLocalStateJson = '';
	let lastLocalAutosaveAttemptJson = '';
	let liveSaveInFlight: Promise<void> | null = null;
	let liveLinkRotationInProgress = false;
	let liveConnectionGeneration = 0;
	let locationGeneration = 0;
	let activeCollaborationRoom = '';
	let initialWorkspaceLocationHandled = false;
	let workbenchApplyNotice = $state('');
	let undoColumn = $state.raw<{ side: WorkbenchPanelId; previous: UiStats; applied: string } | null>(null);
	const canUndoColumn = $derived.by(() => {
		const undo = undoColumn;
		if (!undo || workspaceMode !== 'device') return false;
		return undo.applied === JSON.stringify(panels.find(panel => panel.id === undo.side)?.stats);
	});
	let workbenchApplyNoticeTimeout: number | null = null;
	let pendingGearImports = $state<GearComparisonCandidate[]>([]);
	const touch = new MediaQuery('(pointer: coarse)');
	let focusedField = $state.raw<StatField | null>(null);
	const focusedStatInput = $derived(focusedField
		? statInputId(focusedField.panelId, focusedField.key, focusedField.index)
		: '');
	let collaborationTarget = $state<CollaborationTarget | null>(null);
	let collaborationParticipants = $state.raw<CollaborationParticipant[]>([]);
	let collaborationPopoverOpen = $state(false);
	let draftStatInputs = $state.raw<Record<string, string>>({});
	let outputVisible = $state(true);

	const jazzAuth = getJazzAuthContext();

	$effect(() => {
		const nextRoom =
			(workspaceMode === 'live-edit' || workspaceMode === 'live-view') && liveSlug
				? `${liveSlug}:${workspaceMode}`
				: '';
		if (nextRoom === activeCollaborationRoom) return;
		activeCollaborationRoom = nextRoom;
		collaborationTarget = null;
		collaborationParticipants = [];
		collaborationPopoverOpen = false;
		if (workspaceMode !== 'live-edit') buffsOpen = false;
	});

	// The network can be up while the live subscription is disconnected.
	$effect(() => {
		const db = liveSlug && jazzAuth.session?.db;
		if (!db) return;
		liveUpdatesPaused = db.getSyncStatus().link.state === 'offline';
		return db.onSyncStatusChange(({ link }) => {
			liveUpdatesPaused = link.state === 'offline';
		});
	});

	const activeLocalBuild = $derived(getActiveLocalBuild(localLibrary));
	const collaborationMode = $derived(
		workspaceMode === 'live-edit' || workspaceMode === 'live-view' ? workspaceMode : null
	);
	const collaborationRole = $derived(
		liveBuild?.role ?? (workspaceMode === 'live-edit' ? 'editor' : 'viewer')
	);
	const visibleCollaborationParticipants = $derived(collaborationMode ? collaborationParticipants : []);
	const readOnlyWorkspace = $derived(
		workspaceMode === 'live-view' || workspaceMode === 'snapshot-view'
	);
	const sharedWorkspaceReady = $derived(
		workspaceMode === 'live-edit' ||
		(workspaceMode === 'live-view' && Boolean(liveBuild)) ||
		(workspaceMode === 'snapshot-view' && Boolean(snapshotEnvelope))
	);
	const canForkSharedWorkspace = $derived(
		workspaceMode === 'live-edit' ||
		(workspaceMode === 'live-view' && Boolean(liveBuild)) ||
		(workspaceMode === 'snapshot-view' && snapshotInputsLoaded)
	);
	const snapshotFrozenSummary = $derived(
		snapshotEnvelope ? readSnapshotFrozenSummary(snapshotEnvelope) : undefined
	);
	const snapshotNeedsFrozenResults = $derived(
		workspaceMode === 'snapshot-view' &&
		Boolean(snapshotFrozenSummary) &&
		(snapshotCompatibility?.formula !== 'current' || !snapshotInputsLoaded)
	);
	const snapshotFrozenOnly = $derived(
		workspaceMode === 'snapshot-view' && Boolean(snapshotEnvelope) && !snapshotInputsLoaded
	);
	const displayedBuildTitle = $derived(
		workspaceMode === 'live-edit' ? activeLocalBuild.name :
			snapshotEnvelope?.title ?? liveBuild?.title ?? activeLocalBuild.name
	);
	const buildSummaries = $derived.by(() => {
		const currentLiveBuild = liveBuild;
		return localLibrary.builds.map((build) => ({
			id: build.id,
			name: build.name,
			classPreset: build.state.selectedClassPreset ?? matchClassPreset(build.state.settings),
			target: TARGETS[build.state.settings.target].label.replace(/^\[.*?\] /, ''),
			updatedAt: build.updatedAt,
			hasLiveShare: Boolean(build.liveShare),
			liveSharePinned:
				Boolean(build.liveShare) && currentLiveBuild && currentLiveBuild.publicSlug === build.liveShare?.publicSlug
					? currentLiveBuild.pinned
					: undefined,
			liveShareExpiresAt:
				currentLiveBuild && currentLiveBuild.publicSlug === build.liveShare?.publicSlug
					? currentLiveBuild.expiresAt
					: undefined
		})) satisfies BuildSummary[];
	});
	const recoveredLiveShareSummaries = $derived.by(() => {
		const currentCreatorBuild = liveBuild?.role === 'creator' ? liveBuild : null;
		const discoveredBuilds = recoveredLiveBuilds.map((build) =>
			currentCreatorBuild?.publicSlug === build.publicSlug ? currentCreatorBuild : build
		);
		if (
			currentCreatorBuild &&
			!discoveredBuilds.some((build) => build.publicSlug === currentCreatorBuild.publicSlug)
		) {
			discoveredBuilds.push(currentCreatorBuild);
		}
		return discoveredBuilds
			.sort(
				(left, right) =>
					new Date(right.lastEditedAt).getTime() - new Date(left.lastEditedAt).getTime() ||
					left.publicSlug.localeCompare(right.publicSlug)
			)
			.map((build) => ({
				publicSlug: build.publicSlug,
				title: build.title,
				revision: build.revision,
				pinned: build.pinned,
				lastEditedAt: build.lastEditedAt,
				expiresAt: build.expiresAt,
				attached: localLibrary.builds.some(
					(localBuild) => localBuild.liveShare?.publicSlug === build.publicSlug
				)
			})) satisfies RecoveredLiveShareSummary[];
	});
	const liveShareSummary = $derived.by((): LiveShareSummary | null => {
		if (workspaceMode === 'snapshot-view' || !liveBuild) return null;
		const slug = liveSlug;
		if (!slug) return null;
		const localShare = liveLocalBuildId
			? localLibrary.builds.find((build) => build.id === liveLocalBuildId)?.liveShare
			: undefined;
		const secret = localShare?.publicSlug === slug ? currentEditSecret : null;
		const access = liveBuild.role === 'creator'
			? 'owner'
			: liveBuild.role === 'editor' || workspaceMode === 'live-edit'
				? 'editor'
				: 'viewer';
		return {
			access,
			state: liveBuild.expiresAt && new Date(liveBuild.expiresAt).getTime() <= Date.now()
				? 'expired'
				: 'active',
			viewUrl: liveBuildUrl(slug),
			editUrl: secret ? liveBuildUrl(slug, secret) : null,
			pinned: liveBuild.pinned,
			expiresAt: liveBuild.expiresAt,
			lastEditedAt: liveBuild.lastEditedAt,
			revision: liveBuild.revision
		};
	});
	const sharingStatus = $derived.by((): BuildsSharingStatus => {
		if (workspaceMode === 'snapshot-view') {
			return { kind: 'read-only', label: 'Read-only · Snapshot' };
		}
		if (workspaceMode === 'live-view') {
			if (liveSyncState === 'loading') return { kind: 'syncing', label: 'Connecting…' };
			if (liveSyncState === 'offline') return { kind: 'offline', label: 'Offline · View only' };
			if (liveSyncState === 'error' || liveUpdatesPaused) return { kind: 'error', label: 'Updates paused' };
			return { kind: 'read-only', label: 'Read-only · Live' };
		}
		if (storageError) return { kind: 'error', label: 'Not saved on this device' };
		if (liveConflict) return { kind: 'error', label: 'Conflicting edits' };
		if (liveSyncState === 'loading') return { kind: 'syncing', label: 'Connecting…' };
		if (liveSyncState === 'offline') return { kind: 'offline', label: 'Offline · Saved locally' };
		if (liveSyncState === 'error') return { kind: 'error', label: liveSlug ? "Couldn't sync" : "Couldn't share" };
		if (liveSyncState === 'syncing' || liveDirty) return { kind: 'syncing', label: 'Syncing' };
		if (liveUpdatesPaused && workspaceMode === 'live-edit') return { kind: 'error', label: 'Updates paused' };
		if (workspaceMode === 'live-edit') return { kind: 'synced', label: 'Shared · Up to date' };
		return { kind: 'saved', label: 'Saved on this device' };
	});

	const report = $derived(calculateDashboard(calculator));
	const activeClassPreset = $derived(matchClassPreset(calculator.settings));
	const selectedClassPreset = $derived(calculator.selectedClassPreset ?? activeClassPreset ?? null);
	const selectedClassArt = $derived(getClassArt(selectedClassPreset ?? 'Rainia'));
	const targetItems = Object.entries(TARGETS).map(([value, { label }]) => ({
		value, label: label.replace(/^\[.*?\] /, ''), level: label.slice(1, label.indexOf(']'))
	}));
	const targetName = $derived(TARGETS[calculator.settings.target].label.replace(/^\[.*?\] /, ''));
	const combatContext = $derived([selectedClassPreset, targetName].filter(Boolean).join(' · '));
	const classPresetCustomized = $derived(
		Boolean(calculator.selectedClassPreset) && activeClassPreset !== calculator.selectedClassPreset
	);
	const activeFactorPreset = $derived(QUICK_FACTOR_PRESETS.find(({ values }) =>
		(Object.keys(values) as Array<keyof typeof values>).every(key => values[key] === calculator.settings[key])
	));
	const activeBuffCount = $derived(countActiveBuffs(calculator.selectedBuffs));
	const changedA = $derived(panelHasMeaningfulChanges(calculator.statsA));
	const changedB = $derived(panelHasMeaningfulChanges(calculator.statsB));
	let comparisonOnly = $state(false);
	let searchOpen = $state(false);
	let search = $state('');
	let collapsed = $state<string[]>([]);
	const recentBuilds = $derived(buildSummaries
		.filter(build => build.id !== localLibrary.activeBuildId)
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
		.slice(0, 3));
	let combatOpen = $state(false);
	let preferencesOpen = $state(false);
	let resultOpen = $state(false);
	let buffed = $state(true);
	let compact = $state(false);
	let tipsOpen = $state(false);

	const results = $derived(damageView(report, buffed, changedA || changedB));
	const classVariant = $derived(selectedClassPreset?.match(/\(([^)]+)\)$/)?.[1]);
	const statLabels = $derived(statNames(selectedClassPreset ? selectedClassArt.label : undefined));
	const editedKeys = $derived(STAT_KEYS.filter((key) =>
		[...calculator.statsA[key], ...calculator.statsB[key]].some((value) => value.trim() !== '')
	));
	const query = $derived(search.trim().toLowerCase());
	const groups = $derived(STAT_GROUPS.map(group => ({
		...group,
		collapsed: !searchOpen && !comparisonOnly && collapsed.includes(group.label),
		keys: group.keys.filter(key =>
			(searchOpen || !comparisonOnly || editedKeys.includes(key) || focusedField?.key === key) &&
			statMatches(key, group.label, query)
		)
	})).filter(group => group.keys.length > 0));
	const visibleKeys = $derived(groups.flatMap(group => group.collapsed ? [] : group.keys));
	const previousId = $derived(focusedField && neighborId(focusedField, visibleKeys, -1));
	const nextId = $derived(focusedField && neighborId(focusedField, visibleKeys, 1));

	function resetFilters() {
		comparisonOnly = false;
		search = '';
		searchOpen = false;
		collapsed = [];
	}

	async function toggleSearch() {
		searchOpen = !searchOpen;
		if (!searchOpen) search = '';
		await tick();
		document.getElementById(searchOpen ? 'stat-search' : 'toggle-search')?.focus();
	}

	function setDensity(dense: boolean) {
		compact = dense;
		try {
			window.localStorage.setItem('ltdc:density', dense ? 'compact' : 'regular');
		} catch {
			// The preference still works in this tab if storage is unavailable.
		}
	}

	function loadExample() {
		const library = addLocalBuild(localLibrary, { name: 'Rain check', state: exampleBuild() });
		persistLocalLibrary(library);
		displayActiveBuild();
		buffed = true;
	}

	function copyCurrent() {
		if (workspaceMode !== 'device') return forkCurrentToDrafts();
		duplicateDeviceBuild(localLibrary.activeBuildId);
		showWorkbenchApplyNotice('You’re editing a separate copy.');
	}

	function openSearchShortcut(event: KeyboardEvent) {
		if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
		if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"], [role="alertdialog"]')) return;
		event.preventDefault();
		if (!searchOpen) void toggleSearch();
		else document.getElementById('stat-search')?.focus();
	}

	const workbenchImpactRows = $derived(buildWorkbenchImpactRows(calculator, buffed));
	const workbenchImpactByKey = $derived(
		Object.fromEntries(workbenchImpactRows.map((row) => [row.key, row])) as Record<StatKey, WorkbenchImpactRow>
	);
	const workbenchCellImpacts = $derived(buildWorkbenchCellImpacts(calculator, buffed));
	const workbenchCellImpactById = $derived(
		Object.fromEntries(workbenchCellImpacts.map((impact) => [impact.id, impact])) as Record<
			string,
			WorkbenchCellImpact | undefined
		>
	);
	const hasAChanges = $derived(panelHasEnteredValues(calculator.statsA));
	const hasBChanges = $derived(panelHasEnteredValues(calculator.statsB));
	const pendingGearImport = $derived(pendingGearImports[0]);

	afterNavigate(({ shallow }) => {
		if (shallow || initialWorkspaceLocationHandled) return;
		initialWorkspaceLocationHandled = true;
		void initializeWorkspaceFromLocation();
	});

	onMount(() => {
		try {
			compact = window.localStorage.getItem('ltdc:density') === 'compact';
		} catch {
			// Use regular height when storage is unavailable.
		}
		if (window.sessionStorage.getItem(RECOVERY_CONTINUATION_KEY)) {
			window.sessionStorage.removeItem(RECOVERY_CONTINUATION_KEY);
			openBuilds('backup');
		}
		return () => clearTimeout(backupTimer);
	});

	function handleStorage(event: StorageEvent) {
		if (event.key !== LOCAL_BUILD_LIBRARY_KEY || !event.newValue || storageError) return;
		try {
			let incoming = parseLocalBuildLibrary(event.newValue);
			if (workspaceMode === 'live-edit' && liveLocalBuildId) {
				const localLiveBuild = localLibrary.builds.find((build) => build.id === liveLocalBuildId);
				if (localLiveBuild) {
					const remoteIndex = incoming.builds.findIndex((build) => build.id === liveLocalBuildId);
					const builds = [...incoming.builds];
					if (remoteIndex === -1) builds.push(localLiveBuild);
					else if (new Date(localLiveBuild.updatedAt) > new Date(builds[remoteIndex].updatedAt)) {
						builds[remoteIndex] = localLiveBuild;
					}
					incoming = { ...incoming, activeBuildId: liveLocalBuildId, builds };
				}
			}
			localLibrary = incoming;
			if (workspaceMode === 'device') {
				setCalculatorState(getActiveLocalBuild(incoming).state);
				if (getActiveLocalBuild(incoming).liveShare) void connectActiveLiveShare();
			}
		} catch {
			// Ignore partially written or future-version values from another tab.
		}
	}

	$effect(() => {
		const serialized = JSON.stringify(calculator);
		if (
			!hydrated ||
			readOnlyWorkspace ||
			serialized === lastLocalStateJson ||
			serialized === lastLocalAutosaveAttemptJson
		) return;
		const buildId = workspaceMode === 'live-edit' ? liveLocalBuildId : localLibrary.activeBuildId;
		if (!buildId) return;
		lastLocalAutosaveAttemptJson = serialized;
		if (persistLocalLibrary(updateLocalBuildState(localLibrary, buildId, calculator))) {
			lastLocalStateJson = serialized;
		}
	});

	// Live patches only use editable fields. Frozen results are computed on the server.
	const liveDraft = $derived<LiveBuildContent | null>(
		workspaceMode === 'live-edit' && liveBuild
			? { title: activeLocalBuild.name, state: normalizeState(calculator) }
			: null
	);
	const liveDirty = $derived(Boolean(liveDraft && liveBuild && !sameLiveContent(liveBuild.snapshot, liveDraft)));

	$effect(() => {
		if (!liveDraft || !liveDirty || liveConflict || liveSyncState !== 'synced') return;
		const timer = window.setTimeout(() => void saveLiveBuildNow(), 650);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		return () => {
			if (workbenchApplyNoticeTimeout !== null) {
				window.clearTimeout(workbenchApplyNoticeTimeout);
			}
		};
	});

	const classPresetTriggerAttachment: Attachment<HTMLButtonElement> = (node) => {
		classPresetTrigger = node;
		return () => {
			if (classPresetTrigger === node) classPresetTrigger = null;
		};
	};

	async function initializeWorkspaceFromLocation() {
		const generation = ++locationGeneration;
		invalidateLiveConnection();
		if (!hydrated) {
			const loaded = loadLocalBuildLibrary(window.localStorage);
			localLibrary = loaded.library;
			if (!loaded.ok) storageError = loaded.error.message;
			const active = getActiveLocalBuild(localLibrary);
			setCalculatorState(active.state);
			hydrated = true;
			if (loaded.ok && loaded.migrated) persistLocalLibrary(localLibrary);
		}

		const hash = window.location.hash;
		if (isSnapshotHash(hash)) {
			workspaceMode = 'snapshot-view';
			liveSlug = '';
			liveBuild = null;
			liveLocalBuildId = null;
			currentEditSecret = null;
			pendingEditSecret = '';
			editLinkConfirmOpen = false;
			clearLiveConflict();
			snapshotEnvelope = null;
			snapshotCompatibility = null;
			snapshotInputsLoaded = false;
			snapshotUrl = null;
			await openSnapshotLink(hash, generation);
			return;
		}

		const params = new URLSearchParams(hash.replace(/^#/, ''));
		const sharedSlug = params.get('share')?.trim();
		if (sharedSlug) {
			workspaceMode = 'live-view';
			liveBuild = null;
			liveLocalBuildId = null;
			currentEditSecret = null;
			clearLiveConflict();
			snapshotEnvelope = null;
			snapshotCompatibility = null;
			snapshotInputsLoaded = false;
			snapshotUrl = null;
			pendingEditSecret = params.get('edit')?.trim() ?? '';
			if (pendingEditSecret) await removeEditSecretFromLocation();
			if (generation !== locationGeneration) return;
			liveSlug = sharedSlug;
			await openLiveBuildLink(sharedSlug, generation);
			return;
		}

		if (workspaceMode === 'live-view' || workspaceMode === 'snapshot-view') {
			displayActiveBuild(false);
			return;
		}
		consumeGearComparisonFragment();
		if (workspaceMode === 'device' && activeLocalBuild.liveShare) void connectActiveLiveShare();
	}

	function setCalculatorState(state: CalculatorState) {
		resetFilters();
		titleAction = null;
		clearWorkbenchApplyNotice();
		calculator = normalizeState(state);
		lastLocalStateJson = JSON.stringify(calculator);
		lastLocalAutosaveAttemptJson = lastLocalStateJson;
		clearAllStatDrafts();
	}

	function persistLocalLibrary(nextLibrary: LocalBuildLibrary): boolean {
		localLibrary = nextLibrary;
		const result = saveLocalBuildLibrary(window.localStorage, nextLibrary);
		if (result.ok) {
			storageError = null;
			storageErrorDismissed = false;
			return true;
		}
		storageError = result.error.message;
		storageErrorDismissed = false;
		return false;
	}

	function retryLocalSave() {
		if (readOnlyWorkspace) return;
		lastLocalAutosaveAttemptJson = JSON.stringify(calculator);
		if (persistLocalLibrary(localLibrary)) {
			lastLocalStateJson = lastLocalAutosaveAttemptJson;
		}
	}

	function clearLiveConflict() {
		conflictRemoteBuild = null;
	}

	function invalidateLiveConnection() {
		liveConnectionGeneration += 1;
		observedMetadata = null;
		liveUpdatesPaused = false;
		liveSaveInFlight = null;
		liveRefreshInFlight = null;
		liveLinkRotationInProgress = false;
		acceptingEdit = false;
		editLinkError = null;
		editLinkConfirmOpen = false;
		pendingEditSecret = '';
	}

	function setStat(stats: UiStats, key: StatKey, index: 0 | 1, inputId: string, draftValue: string) {
		const cleaned = cleanNumericText(draftValue);
		// A sign or decimal point can precede the first digit. Keep it local
		// to the editor so it never becomes a saved change on its own.
		stats[key][index] = incompleteNumber(cleaned) ? '' : Number.isFinite(Number(cleaned)) ? cleaned : draftValue;
		setDraftStatInput(inputId, draftValue);
	}

	function incompleteNumber(text: string) {
		return text === '-' || text === '.' || text === '-.';
	}

	function cloneUiStats(stats: UiStats): UiStats {
		return Object.fromEntries(STAT_KEYS.map((key) => [key, [stats[key][0], stats[key][1]]])) as UiStats;
	}

	function replaceColumn(side: ComparisonSide, source?: ComparisonSide) {
		const previous = side === 'a' ? calculator.statsA : calculator.statsB;
		const next = source ? cloneUiStats(source === 'a' ? calculator.statsA : calculator.statsB) : clearUiStats();
		if (side === 'a') calculator.statsA = next;
		else calculator.statsB = next;
		clearDraftsForPanel(side);
		resetFilters();
		showWorkbenchApplyNotice(source
			? `Copied ${source.toUpperCase()} to ${side.toUpperCase()}.`
			: `Cleared Change ${side.toUpperCase()}.`);
		if (workspaceMode === 'device') {
			undoColumn = { side, previous, applied: JSON.stringify(next) };
		}
	}

	function undoColumnChange() {
		if (!undoColumn || !canUndoColumn) return;
		if (undoColumn.side === 'base') calculator.stats = undoColumn.previous;
		else if (undoColumn.side === 'a') calculator.statsA = undoColumn.previous;
		else calculator.statsB = undoColumn.previous;
		clearDraftsForPanel(undoColumn.side);
		clearWorkbenchApplyNotice();
	}

	function swapPanels(event: MouseEvent) {
		clearWorkbenchApplyNotice();
		if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			(event.currentTarget as HTMLElement).querySelector('svg')?.animate(
				[{ transform: 'rotate(0)' }, { transform: 'rotate(180deg)' }],
				{ duration: 300, easing: 'cubic-bezier(.2,.8,.28,1.25)' }
			);
		}
		const nextA = cloneUiStats(calculator.statsB);
		const nextB = cloneUiStats(calculator.statsA);
		calculator.statsA = nextA;
		calculator.statsB = nextB;
		clearDraftsForPanel('a');
		clearDraftsForPanel('b');
	}

	function resetAll() {
		resetOpen = false;
		if (readOnlyWorkspace) return;
		resetFilters();
		calculator = createDefaultState();
		clearWorkbenchApplyNotice();
		showWorkbenchApplyNotice('Current build reset.');
		clearAllStatDrafts();
	}

	async function selectClassPreset(presetName: string) {
		calculator.settings = applyClassPreset(calculator.settings, presetName);
		calculator.selectedClassPreset = presetName;
		classPresetStatus = `${presetName} preset applied.`;
		classPresetOpen = false;
		await tick();
		classPresetTrigger?.focus();
	}

	function updateSlider(key: 'summonWeight' | 'backWeight' | 'minWeight' | 'bossWeight', value: number) {
		calculator.settings[key] = value;
	}

	function liveBuildUrl(slug: string, editSecret?: string) {
		const url = new URL(window.location.href);
		url.hash = new URLSearchParams({
			share: slug,
			...(editSecret ? { edit: editSecret } : {})
		}).toString();
		return url.toString();
	}

	async function getJazzDb() {
		return (await jazzAuth.getSession()).db;
	}

	function rememberRecoveredLiveBuild(build: LiveBuildResource) {
		if (build.role !== 'creator') return;
		recoveredLiveBuilds = [
			build,
			...recoveredLiveBuilds.filter((candidate) => candidate.publicSlug !== build.publicSlug)
		];
	}

	function forgetRecoveredLiveBuild(publicSlug: string) {
		recoveredLiveBuilds = recoveredLiveBuilds.filter(
			(build) => build.publicSlug !== publicSlug
		);
	}

	async function refreshRecoveredLiveShares() {
		if (!jazzAuth.configured || recoveredLiveSharesStatus === 'loading') return;
		recoveredLiveSharesStatus = 'loading';
		recoveredLiveSharesError = null;
		try {
			const db = await getJazzDb();
			const response = await listLiveBuilds(db);
			recoveredLiveBuilds = response.builds;
			recoveredLiveSharesStatus = 'ready';
		} catch (error) {
			recoveredLiveSharesStatus = 'error';
			recoveredLiveSharesError =
				error instanceof Error ? error.message : 'Could not find active live shares.';
		}
	}

	function replaceCurrentHash(params?: URLSearchParams) {
		const url = new URL(window.location.href);
		url.hash = params?.toString() ?? '';
		return goto(url, { replace: true, shallow: true, state: page.state });
	}

	async function openSnapshotLink(hash: string, generation: number) {
		sharingError = null;
		try {
			const decoded = await decodeSnapshotHash(hash);
			if (generation !== locationGeneration) return;
			if (!decoded.compatibility.canLoadState && !readSnapshotFrozenSummary(decoded.envelope)) {
				throw new Error(
					'This newer snapshot does not contain frozen results that this calculator can display.'
				);
			}
			snapshotEnvelope = decoded.envelope;
			snapshotCompatibility = decoded.compatibility;
			snapshotInputsLoaded = decoded.compatibility.canLoadState;
			snapshotUrl = window.location.href;
			if (decoded.compatibility.canLoadState) setCalculatorState(decoded.envelope.state);
			sharingError = decoded.compatibility.warnings.join(' ') || null;
			liveSyncState = 'idle';
		} catch (error) {
			if (generation !== locationGeneration) return;
			snapshotEnvelope = null;
			snapshotCompatibility = null;
			snapshotInputsLoaded = false;
			sharingError = error instanceof Error
				? error.message
				: 'This snapshot link is damaged or was created by a newer app version.';
			liveSyncState = 'error';
		}
	}

	async function openLiveBuildLink(slug: string, generation: number) {
		const connection = ++liveConnectionGeneration;
		sharingError = null;
		liveSyncState = navigator.onLine ? 'loading' : 'offline';
		const isCurrent = () => generation === locationGeneration && connection === liveConnectionGeneration && slug === liveSlug;
		try {
			// A view link is public. Don't put device provisioning on the path to first paint.
			const session = getJazzDb().then(() => null, (error: unknown) => error);
			const { build } = await fetchLiveBuild(slug);
			if (!isCurrent()) return;
			liveBuild = build;
			setCalculatorState(build.snapshot.state);
			if (pendingEditSecret) editLinkConfirmOpen = true;
			const error = await session;
			if (!isCurrent()) return;
			if (error) throw error;
			liveSyncState = navigator.onLine ? 'synced' : 'offline';
		} catch (error) {
			if (!isCurrent()) return;
			handleLiveError(error, liveBuild ? 'Unable to follow changes. Retry to reconnect.' : 'This live build could not be loaded.');
		}
	}

	// Use the last acknowledged fields, including on reload after an offline edit.
	function reconnectBase(local: LocalBuild, remote: LiveBuildResource): LiveBuildContent {
		const share = local.liveShare;
		return {
			title: share?.lastSyncedTitle ?? (share?.revision === remote.revision ? remote.title : local.name),
			state: share?.lastSyncedState ?? (share?.revision === remote.revision ? remote.snapshot.state : local.state)
		};
	}

	async function connectActiveLiveShare() {
		const build = getActiveLocalBuild(localLibrary);
		const share = build.liveShare;
		if (!share) return;
		invalidateLiveConnection();
		const generation = liveConnectionGeneration;
		const buildId = build.id;
		const slug = share.publicSlug;
		const editSecret = share.editSecret ?? null;
		liveSlug = slug;
		liveLocalBuildId = buildId;
		currentEditSecret = editSecret;
		workspaceMode = 'live-edit';
		liveSyncState = navigator.onLine ? 'loading' : 'offline';
		sharingError = null;
		if (!navigator.onLine) return;
		try {
			const db = await getJazzDb();
			const { build: remote } = await fetchLiveBuild(slug, db);
			const active = getActiveLocalBuild(localLibrary);
			if (
				generation !== liveConnectionGeneration ||
				active.id !== buildId ||
				active.liveShare?.publicSlug !== slug
			) return;
			liveBuild = remote;
			if (remote.role === 'viewer') {
				forgetRecoveredLiveBuild(slug);
				detachRevokedLiveShare(
					'This device no longer has edit access. Your local draft was kept unchanged.'
				);
				return;
			}

			if (active.liveShare.editGeneration !== undefined && active.liveShare.editGeneration !== remote.editGeneration) {
				currentEditSecret = null;
			}
			reconcileLiveBuild(remote, reconnectBase(active, remote));
		} catch (error) {
			if (generation !== liveConnectionGeneration) return;
			if (
				error instanceof LiveBuildApiError &&
				(error.code === 'forbidden' || error.code === 'not_found' || error.code === 'expired')
			) {
				forgetRecoveredLiveBuild(slug);
				detachRevokedLiveShare(
					'This live share expired, was stopped, or is no longer owned by this identity. The device draft was kept.'
				);
				return;
			}
			workspaceMode = 'live-edit';
			handleLiveError(error, 'Could not reconnect this live share. Your draft is still saved on this device.');
		}
	}

	function removeEditSecretFromLocation() {
		const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
		params.delete('edit');
		return replaceCurrentHash(params);
	}

	function stripEditSecret() {
		void removeEditSecretFromLocation();
		pendingEditSecret = '';
	}

	function declineEditLink() {
		editLinkError = null;
		stripEditSecret();
		editLinkConfirmOpen = false;
	}

	function handleEditLinkDialogChange(open: boolean) {
		if (acceptingEdit) return;
		editLinkConfirmOpen = open;
		if (!open && pendingEditSecret) declineEditLink();
	}

	async function acceptEditLink() {
		if (acceptingEdit || !liveSlug || !pendingEditSecret || !liveBuild) return;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const secret = pendingEditSecret;
		acceptingEdit = true;
		editLinkError = null;
		sharingError = null;
		try {
			const db = await getJazzDb();
			const { build } = await redeemLiveBuildEdit(db, slug, secret);
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			const existing = localLibrary.builds.find((item) => item.liveShare?.publicSlug === slug);
			const library = existing
				? setActiveLocalBuild(localLibrary, existing.id)
				: addLocalBuild(localLibrary, { name: build.title, state: build.snapshot.state });
			const local = getActiveLocalBuild(library);
			const observed = observedMetadata;
			invalidateLiveConnection();
			liveLocalBuildId = local.id;
			currentEditSecret = secret;
			// An existing draft may have offline edits. Keep its original sync base
			// until the merge succeeds, even if the user reloads during a conflict.
			localLibrary = local.liveShare ? library : updateLocalBuildLiveShare(library, local.id, {
				publicSlug: slug, revision: build.revision
			});
			workspaceMode = 'live-edit';
			liveBuild = build;
			setCalculatorState(local.state);
			reconcileLiveBuild(build, reconnectBase(local, build));
			// Refresh resumes this attached draft. Explicit view links stay read-only.
			void replaceCurrentHash();
			if (observed) void handleLiveRevision(observed);
		} catch (error) {
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			if (error instanceof LiveBuildApiError && ['forbidden', 'bad_request', 'expired', 'not_found'].includes(error.code)) {
				stripEditSecret();
				editLinkConfirmOpen = false;
				editLinkError = 'This edit link is no longer valid. Ask the owner for a new link or keep viewing.';
			} else {
				editLinkError = 'Could not open for editing. Check your connection and try again.';
			}
		} finally {
			if (generation === liveConnectionGeneration) acceptingEdit = false;
		}
	}

	async function createSnapshotLink() {
		const envelope = createSnapshotEnvelope({ title: displayedBuildTitle, state: calculator });
		const hash = await encodeSnapshotHash(envelope);
		const url = new URL(window.location.href);
		url.hash = hash.slice(1);
		snapshotUrl = url.toString();
		return snapshotUrl;
	}

	async function createCurrentLiveShare() {
		if (!jazzAuth.configured) {
			throw new Error('Live sharing is not configured for this deployment. Snapshot links still work.');
		}
		if (readOnlyWorkspace) throw new Error('Fork this build to your device before sharing it.');
		const localBuild = getActiveLocalBuild(localLibrary);
		if (localBuild.liveShare) {
			await connectActiveLiveShare();
			return;
		}

		const generation = ++liveConnectionGeneration;
		const localBuildId = localBuild.id;
		const sharedState = normalizeState(calculator);
		liveSyncState = 'syncing';
		sharingError = null;
		try {
			const db = await getJazzDb();
			const response = await createLiveBuild(db, {
				title: localBuild.name,
				snapshot: createSnapshotEnvelope({ title: localBuild.name, state: sharedState })
			});
			if (!localLibrary.builds.some((build) => build.id === localBuildId)) {
				await stopLiveBuild(db, response.build.publicSlug);
				return;
			}
			rememberRecoveredLiveBuild(response.build);
			persistLocalLibrary(updateLocalBuildLiveShare(localLibrary, localBuildId, {
				publicSlug: response.build.publicSlug,
				editSecret: response.editSecret,
				editGeneration: response.build.editGeneration,
				lastSyncedTitle: response.build.title,
				revision: response.build.revision,
				lastSyncedState: response.build.snapshot.state
			}));
			if (
				generation !== liveConnectionGeneration ||
				getActiveLocalBuild(localLibrary).id !== localBuildId
			) return;
			liveBuild = response.build;
			liveSlug = response.build.publicSlug;
			liveLocalBuildId = localBuildId;
			currentEditSecret = response.editSecret;
			workspaceMode = 'live-edit';
			liveSyncState = 'synced';

			if (!window.localStorage.getItem(RECOVERY_ACK_KEY)) await revealRecoveryPhrase();
		} catch (error) {
			if (generation !== liveConnectionGeneration) return;
			handleLiveError(error, 'Could not create the live share. This draft is still saved on your device.');
			throw error;
		}
	}

	async function saveLiveBuildNow(): Promise<void> {
		if (liveSaveInFlight) return liveSaveInFlight;
		if (liveConflict || !navigator.onLine || liveLinkRotationInProgress) return;
		if (!liveDirty || liveSyncState === 'error') return;
		const operation = (async () => {
			// Only one writer per connection. Recheck after each acknowledgement in
			// case another edit (including an undo) arrived while the request ran.
			while (await saveLiveBuildPass()) {
				if (!liveDirty) break;
			}
		})();
		liveSaveInFlight = operation;
		try {
			await operation;
		} finally {
			if (liveSaveInFlight === operation) liveSaveInFlight = null;
		}
	}

	async function saveLiveBuildPass(): Promise<boolean> {
		if (!liveDraft || !liveBuild || !liveSlug || liveConflict) return false;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const localBuildId = liveLocalBuildId;
		const baseRevision = liveBuild.revision;
		const sent = liveDraft;
		const changes = buildLiveBuildChanges(liveBuild.snapshot, sent);
		if (changes.length === 0) return false;

		liveSyncState = navigator.onLine ? 'syncing' : 'offline';
		if (!navigator.onLine) return false;
		sharingError = null;
		try {
			const db = await getJazzDb();
			const { build } = await patchLiveBuild(db, slug, {
				baseRevision,
				changes
			});
			if (
				generation !== liveConnectionGeneration ||
				workspaceMode !== 'live-edit' ||
				liveSlug !== slug ||
				liveLocalBuildId !== localBuildId
			) return false;
			reconcileLiveBuild(build, sent);
			return !liveConflict;
		} catch (error) {
			if (generation !== liveConnectionGeneration || liveSlug !== slug) return false;
			if (error instanceof LiveBuildApiError && error.code === 'conflict' && error.build) {
				showLiveConflict(error.build);
				return false;
			}
			if (
				error instanceof LiveBuildApiError &&
				(error.code === 'forbidden' || error.code === 'not_found' || error.code === 'expired')
			) {
				detachRevokedLiveShare(
					'This live share is no longer writable. Your unsynced changes remain in this device draft.'
				);
				return false;
			}
			handleLiveError(error, 'Could not sync. Your changes remain saved on this device.');
			return false;
		}
	}

	function showLiveConflict(remote: LiveBuildResource) {
		conflictRemoteBuild = remote;
		liveSyncState = 'error';
		sharingError = 'Choose the shared version or keep your edits in a separate draft.';
	}

	const conflictDetail = $derived.by(() => {
		if (!conflictRemoteBuild || !liveDraft) return null;
		const changes = buildLiveBuildChanges(conflictRemoteBuild.snapshot, liveDraft);
		if (changes.length !== 1) return null;
		const { path, before, after } = changes[0];
		const parts = /^\/state\/(stats[AB]?)\/(\w+)\/([01])$/.exec(path);
		if (!parts) return null;
		const panel = parts[1] === 'statsA' ? 'a' : parts[1] === 'statsB' ? 'b' : 'base';
		const key = parts[2] as StatKey;
		const label = collaborationTargetLabel(statCollaborationTarget(panel, key, parts[3] === '0' ? 0 : 1));
		return { label, shared: before || 'blank', local: after || 'blank' };
	});

	function applyLiveState(state: CalculatorState) {
		const serialized = JSON.stringify(state);
		if (serialized !== JSON.stringify(calculator)) {
			// Remote changes must not reset filters or discard a decimal/sign being typed.
			const active = focusedField;
			const draft = draftStatInputs[focusedStatInput];
			const panel = active?.panelId === 'a' ? 'statsA' : active?.panelId === 'b' ? 'statsB' : 'stats';
			draftStatInputs = active && draft !== undefined &&
				state[panel][active.key][active.index] === calculator[panel][active.key][active.index]
				? { [focusedStatInput]: draft }
				: {};
			calculator = state;
		}
		lastLocalStateJson = serialized;
		lastLocalAutosaveAttemptJson = serialized;
	}

	function libraryWithLiveSync(build: LiveBuildResource, content: LiveBuildContent) {
		if (!liveLocalBuildId || activeLocalBuild.liveShare?.publicSlug !== build.publicSlug) return localLibrary;
		let next = updateLocalBuildState(localLibrary, liveLocalBuildId, content.state);
		if (activeLocalBuild.name !== content.title) next = renameLocalBuild(next, liveLocalBuildId, content.title);
		return updateLocalBuildLiveShare(next, liveLocalBuildId, {
			publicSlug: build.publicSlug,
			...(currentEditSecret ? { editSecret: currentEditSecret } : {}),
			editGeneration: build.editGeneration,
			revision: build.revision,
			lastSyncedTitle: build.title,
			lastSyncedState: build.snapshot.state
		});
	}

	function recordLiveSync(build: LiveBuildResource, content: LiveBuildContent) {
		rememberRecoveredLiveBuild(build);
		persistLocalLibrary(libraryWithLiveSync(build, content));
	}

	function reconcileLiveBuild(build: LiveBuildResource, base: LiveBuildContent) {
		if (!liveDraft) return;
		const { content, conflict } = mergeLiveBuildContent(base, liveDraft, build.snapshot);
		if (conflict) {
			showLiveConflict(build);
			return;
		}
		liveBuild = build;
		applyLiveState(content.state);
		recordLiveSync(build, content);
		sharingError = null;
		liveSyncState = navigator.onLine ? 'synced' : 'offline';
	}

	async function refreshLiveBuild() {
		if (!liveSlug || !liveBuild || !navigator.onLine) return;
		if (liveRefreshInFlight) return liveRefreshInFlight;
		const operation = fetchLiveUpdate(liveSlug, liveConnectionGeneration);
		liveRefreshInFlight = operation;
		try {
			await operation;
		} finally {
			if (liveRefreshInFlight === operation) liveRefreshInFlight = null;
		}
	}

	async function fetchLiveUpdate(slug: string, generation: number) {
		const isCurrent = () => generation === liveConnectionGeneration && slug === liveSlug;
		try {
			const db = workspaceMode === 'live-edit' ? await getJazzDb() : undefined;
			if (!isCurrent()) return;
			const { build } = await fetchLiveBuild(slug, db);
			// A save may have started while this read was in flight.
			if (liveSaveInFlight) await liveSaveInFlight;
			if (!isCurrent() || !liveBuild || build.revision < liveBuild.revision ||
				build.editGeneration < liveBuild.editGeneration) return;
			if (workspaceMode === 'live-edit') {
				if (build.role === 'viewer') {
					detachRevokedLiveShare('Edit access was revoked. Your local draft was kept unchanged.');
					return;
				}
				if (build.editGeneration !== liveBuild.editGeneration) currentEditSecret = null;
				if (liveConflict) {
					conflictRemoteBuild = build;
					return;
				}
				reconcileLiveBuild(build, liveBuild.snapshot);
			} else {
				liveBuild = build;
				applyLiveState(build.snapshot.state);
				sharingError = null;
				liveSyncState = navigator.onLine ? 'synced' : 'offline';
			}
		} catch (error) {
			if (!isCurrent()) return;
			if (error instanceof LiveBuildApiError && ['forbidden', 'not_found', 'expired'].includes(error.code)) {
				if (workspaceMode === 'live-edit') {
					detachRevokedLiveShare('This live share is no longer writable. Your local draft was kept unchanged.');
				} else {
					handleLiveUnavailable();
				}
				return;
			}
			handleLiveError(error, 'Could not refresh the shared build.');
		}
	}

	async function handleLiveRevision(metadata: LiveBuildMetadata) {
		observedMetadata = metadata;
		const generation = liveConnectionGeneration;
		// Most notifications during a write are our own echo. Check against its acknowledgement.
		if (liveSaveInFlight) await liveSaveInFlight;
		if (liveRefreshInFlight) await liveRefreshInFlight;
		const current = conflictRemoteBuild ?? liveBuild;
		if (generation !== liveConnectionGeneration || !current || liveLinkRotationInProgress ||
			!needsLiveRefresh(current, metadata)) return;
		await refreshLiveBuild();
	}

	function handleLiveUnavailable() {
		if (workspaceMode === 'live-edit') {
			void refreshLiveBuild();
			return;
		}
		invalidateLiveConnection();
		buildsSharingOpen = false;
		liveBuild = null;
		liveSyncState = 'error';
		sharingError = 'The link may have expired or the owner may have stopped sharing.';
	}

	function detachRevokedLiveShare(message: string) {
		forgetRecoveredLiveBuild(liveSlug);
		const localBuildId = liveLocalBuildId;
		invalidateLiveConnection();
		if (localBuildId && localLibrary.builds.some((build) => build.id === localBuildId)) {
			persistLocalLibrary(updateLocalBuildLiveShare(localLibrary, localBuildId, undefined));
		}
		workspaceMode = 'device';
		liveBuild = null;
		liveSlug = '';
		liveLocalBuildId = null;
		currentEditSecret = null;
		clearLiveConflict();
		sharingError = null;
		liveSyncState = 'idle';
		void replaceCurrentHash();
		showWorkbenchApplyNotice(message);
	}

	function handleLiveError(error: unknown, fallback: string) {
		if (liveConflict) return;
		sharingError = error instanceof LiveBuildApiError ? error.message : fallback;
		liveSyncState = navigator.onLine ? 'error' : 'offline';
	}

	async function pinCurrentLiveShare(pinned: boolean) {
		if (!liveSlug || !liveBuild) return;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const db = await getJazzDb();
		const { build } = await setLiveBuildPinned(db, slug, pinned);
		if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
		if (!build.pinned && build.expiresAt && Date.parse(build.expiresAt) <= Date.now()) {
			detachRevokedLiveShare('The unpinned link expired. Your draft is still on this device.');
			return;
		}
		liveBuild = { ...liveBuild, pinned: build.pinned, expiresAt: build.expiresAt };
		rememberRecoveredLiveBuild(liveBuild);
		if (needsLiveRefresh(liveBuild, build)) await refreshLiveBuild();
	}

	async function rotateCurrentEditLink() {
		if (!liveSlug || liveLinkRotationInProgress) return;
		const slug = liveSlug;
		const connection = liveConnectionGeneration;
		await saveLiveBuildNow();
		if (slug !== liveSlug || connection !== liveConnectionGeneration || workspaceMode !== 'live-edit' || !liveBuild) return;
		if (liveConflict || liveDirty) throw new Error('Sync your edits before replacing the link.');
		liveLinkRotationInProgress = true;
		const generation = ++liveConnectionGeneration;
		liveRefreshInFlight = null;
		try {
			const db = await getJazzDb();
			const response = await rotateLiveBuildEditLink(db, slug);
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			currentEditSecret = response.editSecret;
			reconcileLiveBuild(response.build, liveBuild.snapshot);
		} finally {
			if (generation === liveConnectionGeneration) {
				liveLinkRotationInProgress = false;
				if (liveDirty) void saveLiveBuildNow();
				if (observedMetadata) void handleLiveRevision(observedMetadata);
			}
		}
	}

	async function stopCurrentLiveShare() {
		if (!liveSlug) return;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const localBuildId = liveLocalBuildId;
		const db = await getJazzDb();
		await stopLiveBuild(db, slug);
		if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
		forgetRecoveredLiveBuild(slug);
		if (localBuildId) {
			persistLocalLibrary(updateLocalBuildLiveShare(localLibrary, localBuildId, undefined));
		}
		liveBuild = null;
		invalidateLiveConnection();
		liveSlug = '';
		currentEditSecret = null;
		liveLocalBuildId = null;
		workspaceMode = 'device';
		clearLiveConflict();
		liveSyncState = 'idle';
		sharingError = null;
		showWorkbenchApplyNotice('Sharing stopped. Draft kept on this device.');
		void replaceCurrentHash();
	}

	function openLocalBuild(buildId: string) {
		persistLocalLibrary(setActiveLocalBuild(localLibrary, buildId));
		displayActiveBuild();
	}

	function displayActiveBuild(clearLocation = true) {
		invalidateLiveConnection();
		const build = getActiveLocalBuild(localLibrary);
		workspaceMode = 'device';
		liveBuild = null;
		liveSlug = '';
		liveLocalBuildId = null;
		currentEditSecret = null;
		snapshotEnvelope = null;
		snapshotCompatibility = null;
		snapshotInputsLoaded = false;
		snapshotUrl = null;
		sharingError = null;
		clearLiveConflict();
		liveSyncState = 'idle';
		setCalculatorState(build.state);
		if (clearLocation) void replaceCurrentHash();
		if (build.liveShare) void connectActiveLiveShare();
	}

	function createDeviceBuild(name: string) {
		const nextLibrary = addLocalBuild(localLibrary, { name });
		persistLocalLibrary(nextLibrary);
		displayActiveBuild();
	}

	function renameDeviceBuild(buildId: string, name: string) {
		persistLocalLibrary(renameLocalBuild(localLibrary, buildId, name));
	}

	function duplicateDeviceBuild(buildId: string) {
		const nextLibrary = duplicateLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		displayActiveBuild();
	}

	function deleteDeviceBuild(buildId: string) {
		const wasCurrent = buildId === localLibrary.activeBuildId;
		const nextLibrary = deleteLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		if (wasCurrent) displayActiveBuild();
	}

	function resetDeviceBuild(buildId: string) {
		const nextLibrary = resetLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		if (buildId === nextLibrary.activeBuildId) setCalculatorState(getActiveLocalBuild(nextLibrary).state);
	}

	function forkCurrentToDrafts() {
		const name = `${displayedBuildTitle} copy`;
		const state = normalizeState(calculator);
		// Save the copy and restore the linked draft in a single storage write.
		const library = conflictRemoteBuild
			? libraryWithLiveSync(conflictRemoteBuild, conflictRemoteBuild.snapshot)
			: localLibrary;
		const next = addLocalBuild(library, { name, state });
		const previous = localLibrary;
		if (!persistLocalLibrary(next)) {
			localLibrary = previous;
			return;
		}
		displayActiveBuild();
		showDraftNotice('Saved a copy on this device.');
	}

	function openMyDrafts() {
		if (readOnlyWorkspace) displayActiveBuild();
		openBuilds('drafts');
	}

	function loadSharedConflictVersion() {
		if (!conflictRemoteBuild) return;
		liveBuild = conflictRemoteBuild;
		applyLiveState(liveBuild.snapshot.state);
		recordLiveSync(liveBuild, liveBuild.snapshot);
		clearLiveConflict();
		sharingError = null;
		liveSyncState = navigator.onLine ? 'synced' : 'offline';
	}

	async function attachRecoveredLiveShareToDevice(publicSlug: string) {
		if (workspaceMode === 'live-edit') await saveLiveBuildNow();

		let recoveredBuild: LiveBuildResource;
		try {
			const db = await getJazzDb();
			const response = await fetchLiveBuild(publicSlug, db);
			recoveredBuild = response.build;
		} catch (error) {
			if (
				error instanceof LiveBuildApiError &&
				(error.code === 'expired' || error.code === 'not_found')
			) {
				forgetRecoveredLiveBuild(publicSlug);
				recoveredLiveSharesStatus = 'ready';
				throw new Error('This live share expired or was stopped before it could be attached.');
			}
			throw error;
		}

		if (recoveredBuild.role !== 'creator') {
			forgetRecoveredLiveBuild(publicSlug);
			throw new Error('This live-share identity no longer owns that share. Refresh the list and try again.');
		}
		rememberRecoveredLiveBuild(recoveredBuild);

		const previousLibrary = localLibrary;
		const attached = attachRecoveredLiveShareToLibrary(localLibrary, {
			publicSlug: recoveredBuild.publicSlug,
			name: recoveredBuild.title,
			state: recoveredBuild.snapshot.state,
			revision: recoveredBuild.revision
		});
		if (!attached.created) {
			if (
				workspaceMode !== 'live-edit' ||
				liveLocalBuildId !== attached.buildId ||
				liveSlug !== recoveredBuild.publicSlug
			) {
				openLocalBuild(attached.buildId);
			}
			buildsSharingOpen = true;
			buildsSharingTab = 'share';
			showWorkbenchApplyNotice('Opened the recovered share on this device.');
			return;
		}

		if (!persistLocalLibrary(attached.library)) {
			localLibrary = previousLibrary;
			throw new Error(storageError ?? 'Could not attach this live share to the device library.');
		}

		invalidateLiveConnection();
		workspaceMode = 'live-edit';
		liveBuild = recoveredBuild;
		liveSlug = recoveredBuild.publicSlug;
		liveLocalBuildId = attached.buildId;
		currentEditSecret = null;
		pendingEditSecret = '';
		editLinkConfirmOpen = false;
		snapshotEnvelope = null;
		snapshotCompatibility = null;
		snapshotInputsLoaded = false;
		snapshotUrl = null;
		sharingError = null;
		clearLiveConflict();
		setCalculatorState(recoveredBuild.snapshot.state);
		liveSyncState = 'synced';
		void replaceCurrentHash();
		buildsSharingOpen = true;
		buildsSharingTab = 'share';
		showWorkbenchApplyNotice('Attached the recovered share to this device.');
	}

	async function revealRecoveryPhrase() {
		const { RecoveryPhrase } = await import('jazz-tools/passphrase');
		const session = await jazzAuth.getSession();
		recoveryPhrase = RecoveryPhrase.fromSecret(session.exportDeviceKey());
		recoveryDialogOpen = true;
	}

	function acknowledgeRecoveryPhrase() {
		window.localStorage.setItem(RECOVERY_ACK_KEY, 'acknowledged');
		recoveryPhrase = null;
		recoveryDialogOpen = false;
	}

	async function restoreLiveShareIdentity(phrase: string) {
		const { RecoveryPhrase } = await import('jazz-tools/passphrase');
		const recoveredSecret = RecoveryPhrase.toSecret(phrase);
		window.sessionStorage.setItem(RECOVERY_CONTINUATION_KEY, 'pending');
		recoveredLiveBuilds = [];
		recoveredLiveSharesError = null;
		recoveredLiveSharesStatus = 'loading';
		try {
			const session = await jazzAuth.getSession();
			await session.restoreDeviceAccount(recoveredSecret);
		} catch (error) {
			window.sessionStorage.removeItem(RECOVERY_CONTINUATION_KEY);
			recoveredLiveSharesStatus = 'error';
			throw error;
		}
		window.location.reload();
	}

	function handleJazzRuntimeError(error: unknown, reset: () => void) {
		resetLiveRoom = reset;
		if (liveSlug) {
			handleLiveError(error, 'The live connection could not start.');
		}
	}

	async function retrySharing() {
		if (liveConflict || !navigator.onLine) return;
		if (liveBuild && liveSlug) {
			const generation = liveConnectionGeneration;
			liveSyncState = 'loading';
			sharingError = null;
			try {
				const db = await getJazzDb();
				if (generation !== liveConnectionGeneration) return;
				const link = db.getSyncStatus().link;
				if (link.state === 'offline' && !link.retrying) await db.reconnect();
				if (generation !== liveConnectionGeneration) return;
				resetLiveRoom?.();
				resetLiveRoom = undefined;
			} catch (error) {
				if (generation === liveConnectionGeneration) handleLiveError(error, 'Could not reconnect to live updates.');
				return;
			}
			if (liveDirty) await saveLiveBuildNow();
			else await refreshLiveBuild();
			return;
		}
		if (liveSlug && workspaceMode === 'live-view') {
			await openLiveBuildLink(liveSlug, locationGeneration);
			return;
		}
		if (activeLocalBuild.liveShare) await connectActiveLiveShare();
	}

	async function retryPersistence() {
		if (storageError) {
			retryLocalSave();
			return;
		}
		await retrySharing();
	}

	function handleOnline() {
		if (liveConflict) {
			void refreshLiveBuild();
		} else if (workspaceMode === 'live-edit' || workspaceMode === 'live-view') {
			void retrySharing();
		}
	}

	function handleOffline() {
		if (workspaceMode === 'live-edit' || workspaceMode === 'live-view') liveSyncState = 'offline';
	}

	function handleVisibilityChange() {
		if (document.visibilityState === 'hidden' && workspaceMode === 'live-edit') {
			void saveLiveBuildNow();
		}
	}

	function safeFilename(name: string) {
		return name.trim().replace(/[^a-z0-9._-]+/giu, '-').replace(/^-+|-+$/gu, '') || 'latale-build';
	}

	function downloadJson(filename: string, value: string) {
		const url = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		link.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 0);
	}

	function exportCurrentBuild() {
		downloadJson(`${safeFilename(displayedBuildTitle)}.json`, serializeState(calculator));
	}

	function exportBuildLibrary() {
		downloadJson('latale-build-library.json', serializeLocalBuildBackup(localLibrary));
	}

	function clearBackupStatus() {
		clearTimeout(backupTimer);
		backupNotice = '';
		backupError = null;
	}

	function showDraftNotice(message: string) {
		openBuilds('drafts');
		backupNotice = message;
		backupTimer = setTimeout(clearBackupStatus, 6000);
	}

	function requestBackupImport() {
		clearBackupStatus();
		backupInput?.click();
	}

	async function importBackupFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		let text: string;
		try {
			text = await file.text();
		} catch {
			backupError = 'Couldn’t read the backup. Choose the file again.';
			return;
		}
		try {
			const merged = mergeLocalBuildBackup(localLibrary, text);
			persistLocalLibrary(merged.library);
			showDraftNotice(`${merged.importedCount} ${merged.importedCount === 1 ? 'draft' : 'drafts'} imported.`);
			return;
		} catch {
			try {
				const state = parseLegacyCalculatorStateBackup(text);
				const nextLibrary = addLocalBuild(localLibrary, {
					name: file.name.replace(/\.json$/iu, ''),
					state
				});
				persistLocalLibrary(nextLibrary);
				displayActiveBuild();
				showDraftNotice('Build backup imported.');
				return;
			} catch {
				backupError = 'Choose a JSON file exported from this calculator.';
			}
		}
	}

	function applyScreenshotImportResult(nextStats: UiStats, notice: string) {
		resetFilters();
		const previous = calculator.stats;
		calculator.stats = nextStats;
		clearDraftsForPanel('base');
		showWorkbenchApplyNotice(notice);
		if (workspaceMode === 'device') {
			undoColumn = { side: 'base', previous, applied: JSON.stringify(nextStats) };
		}
	}

	function showWorkbenchApplyNotice(message: string) {
		undoColumn = null;
		workbenchApplyNotice = message;
		if (workbenchApplyNoticeTimeout !== null) {
			window.clearTimeout(workbenchApplyNoticeTimeout);
		}
		workbenchApplyNoticeTimeout = window.setTimeout(() => {
			workbenchApplyNotice = '';
			undoColumn = null;
			workbenchApplyNoticeTimeout = null;
		}, 7000);
	}

	function clearWorkbenchApplyNotice() {
		undoColumn = null;
		workbenchApplyNotice = '';
		if (workbenchApplyNoticeTimeout === null) return;
		window.clearTimeout(workbenchApplyNoticeTimeout);
		workbenchApplyNoticeTimeout = null;
	}

	function consumeGearComparisonFragment() {
		const fragmentParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
		if (!fragmentParams.has(LT_GEAR_FRAGMENT_PARAM)) return;

		const payload = parseGearComparisonFragment(window.location.hash);
		fragmentParams.delete(LT_GEAR_FRAGMENT_PARAM);
		void replaceCurrentHash(fragmentParams);

		if (!payload) {
			showWorkbenchApplyNotice('Gear comparison link could not be imported.');
			return;
		}

		pendingGearImports = payload.candidates;
		processPendingGearImports();
	}

	function processPendingGearImports() {
		while (pendingGearImports.length > 0) {
			const target = findFirstEmptyChangeTarget(calculator);
			if (!target) {
				gearImportOpen = true;
				return;
			}

			applyGearComparisonCandidate(pendingGearImports[0], target);
			pendingGearImports = pendingGearImports.slice(1);
		}

		gearImportOpen = false;
	}

	function applyGearComparisonCandidate(candidate: GearComparisonCandidate, target: ChangeTarget) {
		resetFilters();
		const previous = target === 'a' ? calculator.statsA : calculator.statsB;
		calculator = mergeGearComparisonCandidate(calculator, candidate, target);
		clearDraftsForPanel(target);
		const skipped = candidate.omitted.length;
		const skippedText = skipped === 0
			? ''
			: ` Skipped ${skipped} unsupported ${skipped === 1 ? 'stat' : 'stats'}.`;
		showWorkbenchApplyNotice(
			`${candidate.item.pieceType} imported into Change ${target.toUpperCase()}.${skippedText}`
		);
		if (workspaceMode === 'device') {
			const next = target === 'a' ? calculator.statsA : calculator.statsB;
			undoColumn = { side: target, previous, applied: JSON.stringify(next) };
		}
	}

	function replaceChangeWithPendingGearImport(target: ChangeTarget) {
		if (!pendingGearImport) return;

		applyGearComparisonCandidate(pendingGearImport, target);
		pendingGearImports = pendingGearImports.slice(1);
		gearImportOpen = false;
		processPendingGearImports();
	}

	function cancelPendingGearImports() {
		pendingGearImports = [];
		gearImportOpen = false;
		showWorkbenchApplyNotice('Gear comparison import cancelled.');
	}

	function setBuffs(next: SelectedBuffs) {
		calculator.selectedBuffs = next;
	}

	function openBuffsSheet() {
		if (readOnlyWorkspace) {
			auditOpen = true;
			return;
		}
		buffsOpen = true;
		if (workspaceMode === 'live-edit') collaborationTarget = 'buffs';
	}

	function handleBuffsOpenChange(open: boolean) {
		if (!open && collaborationTarget === 'buffs') collaborationTarget = null;
	}

	function weightCollaborationTarget(
		key: 'minWeight' | 'summonWeight' | 'backWeight' | 'bossWeight'
	): CollaborationTarget {
		let parameterKey: CollaborationParameterKey;
		if (key === 'minWeight') parameterKey = 'minimum-weight';
		else if (key === 'summonWeight') parameterKey = 'summon-weight';
		else if (key === 'backWeight') parameterKey = 'back-weight';
		else parameterKey = 'boss-weight';
		return parameterCollaborationTarget(parameterKey);
	}

	function readCollaborationTarget(element: EventTarget | null): CollaborationTarget | null {
		if (!(element instanceof Element)) return null;
		return parseCollaborationTarget(
			element.closest<HTMLElement>('[data-collaboration-target]')?.dataset.collaborationTarget
		);
	}

	function handleCollaborationInteraction(event: FocusEvent | PointerEvent) {
		if (workspaceMode !== 'live-edit') return;
		collaborationTarget = readCollaborationTarget(event.target);
	}

	function handleCollaborationParticipants(participants: CollaborationParticipant[]) {
		collaborationParticipants = participants;
	}

	function remoteCollaboratorsForTarget(target: CollaborationTarget) {
		return visibleCollaborationParticipants.filter(
			(participant) => !participant.isSelf && participant.mode === 'edit' && participant.target === target
		);
	}

	function remoteCollaboratorsForSurface(target: CollaborationTarget) {
		const surface = collaborationTargetSurface(target);
		return visibleCollaborationParticipants.filter(
			(participant) =>
				!participant.isSelf &&
				participant.mode === 'edit' &&
				participant.target !== null &&
				collaborationTargetSurface(participant.target) === surface
		);
	}

	function remoteCollaboratorsForPanel(panelId: WorkbenchPanelId) {
		const prefix = `stat:${panelId}:`;
		return visibleCollaborationParticipants.filter(
			(participant) =>
				!participant.isSelf &&
				participant.mode === 'edit' &&
				participant.target?.startsWith(prefix)
		);
	}

	function participantActivity(participant: CollaborationParticipant) {
		if (participant.mode === 'view') return 'Viewing';
		return participant.target ? collaborationTargetLabel(participant.target) : 'Editing';
	}

	function participantDisplayName(participant: CollaborationParticipant) {
		return participant.isSelf ? 'You' : participant.alias;
	}

	function visibleCollaborationTarget(target: CollaborationTarget) {
		const selector = `[data-collaboration-target="${CSS.escape(target)}"]`;
		return Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
			(element) => element.getClientRects().length > 0
		);
	}

	async function revealCollaborationParticipant(participant: CollaborationParticipant) {
		const target = participant.target;
		if (!target || (workspaceMode === 'live-view' && target === 'buffs')) return;

		collaborationPopoverOpen = false;
		if (collaborationTargetPanel(target)) resetFilters();
		combatOpen = target === 'parameters' || (
			target.startsWith('parameter:') && target !== 'parameter:target' && target !== 'parameter:class-preset'
		);
		if (target === 'buffs') buffsOpen = true;
		else if (buffsOpen) buffsOpen = false;

		await tick();
		const element = visibleCollaborationTarget(target);
		if (!element) return;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		element.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
	}

	function inputValue(event: Event) {
		return (event.currentTarget as HTMLInputElement).value;
	}

	function panelLabel(panelId: WorkbenchPanelId) {
		return panelId === 'base' ? 'Base' : `Change ${panelId.toUpperCase()}`;
	}

	function inputDraftValue(inputId: string, storedValue: string | undefined) {
		return Object.hasOwn(draftStatInputs, inputId) ? draftStatInputs[inputId] : (storedValue ?? '');
	}

	function setDraftStatInput(inputId: string, value: string) {
		draftStatInputs = { ...draftStatInputs, [inputId]: value };
	}

	function clearDraftsForPanel(panelId: WorkbenchPanelId) {
		draftStatInputs = Object.fromEntries(
			Object.entries(draftStatInputs).filter(([key]) => !key.startsWith(`${panelId}-`))
		);
	}

	function clearAllStatDrafts() {
		draftStatInputs = {};
	}

	function displayOverlayValue(value: string | undefined, panelId: WorkbenchPanelId) {
		const cleaned = cleanNumericText(value ?? '');
		if (!cleaned) return cleaned;
		const parsed = Number(cleaned);
		if (!Number.isFinite(parsed)) return cleaned;
		const formatted = statInputFormatter.format(parsed);
		return panelId !== 'base' && parsed > 0 ? `+${formatted}` : formatted;
	}

	function inputState(
		panelId: WorkbenchPanelId,
		value: string | undefined,
		inputId: string,
		index: 0 | 1
	): WorkbenchInputState {
		const draftValue = inputDraftValue(inputId, value);
		const cleaned = cleanNumericText(value ?? '');
		const numericValue = Number(cleaned);
		const focused = focusedStatInput === inputId;
		const invalid = cleaned !== '' && !Number.isFinite(numericValue);

		return {
			displayValue: displayOverlayValue(value, panelId),
			draftValue,
			filled: Number.isFinite(numericValue) && Math.abs(numericValue) > INPUT_EPSILON,
			focused,
			hasContent: draftValue !== '' || cleaned !== '',
			invalid,
			showDisplayOverlay: !focused && cleaned !== '' && !invalid,
			showPercentSuffix: index === 1 && !(focused && draftValue.trimEnd().endsWith('%'))
		};
	}

	function focusStatInput(field: StatField, event: FocusEvent) {
		focusedField = field;
		(event.currentTarget as HTMLInputElement).select();
	}

	function blurStatInput() {
		const draft = draftStatInputs[focusedStatInput];
		if (draft && incompleteNumber(cleanNumericText(draft))) setDraftStatInput(focusedStatInput, '');
		focusedField = null;
		if (liveDirty) void saveLiveBuildNow();
	}

	function clearStatValue(stats: UiStats, panelId: WorkbenchPanelId, key: StatKey, index: 0 | 1) {
		stats[key][index] = '';
		setDraftStatInput(statInputId(panelId, key, index), '');
	}

	function handleStatPaste(
		event: ClipboardEvent,
		stats: UiStats,
		key: StatKey,
		index: 0 | 1,
		inputId: string
	) {
		const text = event.clipboardData?.getData('text');
		if (text === undefined) return;
		const cleaned = cleanNumericText(text);
		event.preventDefault();

		const input = event.currentTarget as HTMLInputElement;
		if (document.execCommand?.('insertText', false, cleaned)) return;

		const start = input.selectionStart ?? input.value.length;
		const end = input.selectionEnd ?? input.value.length;
		const nextValue = `${input.value.slice(0, start)}${cleaned}${input.value.slice(end)}`;
		input.value = nextValue;
		const nextCursor = start + cleaned.length;
		input.setSelectionRange(nextCursor, nextCursor);
		setStat(stats, key, index, inputId, nextValue);
	}

	function moveStatFocus(id: string | null | undefined) {
		if (!id) return;
		const input = document.getElementById(id);
		input?.focus({ preventScroll: true });
		input?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	function toggleSign() {
		if (!focusedField || focusedField.panelId === 'base' || readOnlyWorkspace) return;
		const { panelId, key, index } = focusedField;
		const stats = panelId === 'a' ? calculator.statsA : calculator.statsB;
		const text = cleanNumericText(inputDraftValue(focusedStatInput, stats[key][index]));
		setStat(stats, key, index, focusedStatInput, text.startsWith('-') ? text.slice(1) : '-' + text);
	}

	function handleStatKeydown(event: KeyboardEvent) {
		if (event.isComposing) return;
		if (event.key === 'Escape') {
			if (searchOpen) document.querySelector<HTMLInputElement>('#stat-search')?.select();
			else (event.currentTarget as HTMLInputElement).blur();
			return;
		}
		if (!['Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
		event.preventDefault();
		const backwards = event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey);
		if (!backwards && !nextId && event.key === 'Enter') (event.currentTarget as HTMLInputElement).blur();
		else moveStatFocus(backwards ? previousId : nextId);
	}

	function cellImpactFor(panelId: WorkbenchPanelId, key: StatKey, index: 0 | 1) {
		if (panelId === 'base') return undefined;
		return workbenchCellImpactById[cellImpactId(panelId, key, index)];
	}

	function formatPercent(value: number) {
		return `${(value * 100).toFixed(1)}%`;
	}

	function observeResult(update: (visible: boolean) => void): Attachment<HTMLElement> {
		return (node) => {
			const observer = new IntersectionObserver(
				([entry]) => update(entry.intersectionRatio >= 0.5),
				{ rootMargin: '-70px 0px 0px', threshold: 0.5 }
			);
			observer.observe(node);
			return () => observer.disconnect();
		};
	}

	const observeOutput = observeResult((visible) => (outputVisible = visible));

	function scrollToSection(id: string) {
		document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
	}

	function countActiveBuffs(selectedBuffs: SelectedBuffs) {
		let count = 0;
		for (const tier of Object.values(selectedBuffs)) {
			for (const [groupName, value] of Object.entries(tier)) {
				if (groupName === 'single') {
					count += Object.values(value as Record<string, boolean>).filter(Boolean).length;
				} else if (typeof value === 'string' && value !== 'None') {
					count += 1;
				}
			}
		}
		return count;
	}

</script>

<svelte:window
	onkeydown={openSearchShortcut}
	ononline={handleOnline}
	onoffline={handleOffline}
	onhashchange={initializeWorkspaceFromLocation}
	onstorage={handleStorage}
/>
<svelte:document
	onvisibilitychange={handleVisibilityChange}
	onfocusin={handleCollaborationInteraction}
	onpointerdown={handleCollaborationInteraction}
/>

<svelte:head>
	<title>LaTale Damage Calculator</title>
	<meta
		name="description"
		content="Compare LaTale builds, calculate damage against normal enemies and bosses, and see how buffs change your stats."
	/>
	{#if workspaceMode !== 'device'}
		<meta name="robots" content="noindex,nofollow" />
	{/if}
</svelte:head>

<svelte:boundary onerror={handleJazzRuntimeError}>
	{#if liveSlug}
		{#await import('#lib/live-builds/room.js') then { JazzProvider, LiveBuildSubscription, LiveBuildPresence }}
			{#if liveBuild && jazzAuth.session}
				<JazzProvider session={jazzAuth.session}>
					{#snippet loading()}{/snippet}
					{#key liveSlug}
						<LiveBuildSubscription
							slug={liveSlug}
							onRevision={handleLiveRevision}
							onUnavailable={handleLiveUnavailable}
							onError={(error) => handleLiveError(error, 'The live connection was interrupted.')}
						>
							{#snippet children(buildId, generation)}
								{#if collaborationMode}
									<LiveBuildPresence
										{buildId}
										{generation}
										slug={liveSlug}
										mode={collaborationMode}
										role={collaborationRole}
										target={workspaceMode === 'live-edit' ? collaborationTarget : null}
										onParticipants={handleCollaborationParticipants}
									/>
								{/if}
							{/snippet}
						</LiveBuildSubscription>
					{/key}
				</JazzProvider>
			{/if}
		{/await}
	{/if}
</svelte:boundary>

<input
	bind:this={backupInput}
	type="file"
	accept="application/json,.json"
	hidden
	aria-label="Import build backup"
	onchange={importBackupFile}
/>

{#if storageError && !storageErrorDismissed && !readOnlyWorkspace}
	<div class="fixed inset-x-4 top-4 z-[60] mx-auto max-w-xl">
		<Alert.Root variant="destructive" class="shadow-lg">
			<AlertTriangleIcon />
			<Alert.Title>Changes are not being saved on this device</Alert.Title>
			<Alert.Description>{storageError}</Alert.Description>
			<div class="col-span-full mt-3 flex flex-wrap gap-2">
				<Button size="sm" variant="outline" onclick={retryLocalSave}>Retry save</Button>
				<Button size="sm" variant="outline" onclick={exportBuildLibrary}>Export backup</Button>
				<Button size="sm" variant="ghost" onclick={() => (storageErrorDismissed = true)}>Dismiss</Button>
			</div>
		</Alert.Root>
	</div>
{/if}

{#if readOnlyWorkspace && !sharedWorkspaceReady}
	<main class="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-5">
		<Card.Root class="snapshot-card">
			<Card.Header>
				<img src={mascot} alt="" width="46" height="46" />
				{#if sharingError || liveSyncState === 'offline'}
					<Card.Title role="alert">{liveSyncState === 'offline' ? 'You’re offline' : 'Shared build unavailable'}</Card.Title>
					<Card.Description>
						{liveSyncState === 'offline' ? 'This build will open when your connection returns.' : sharingError}
					</Card.Description>
				{:else}
					<Card.Title class="flex items-center gap-2" role="status"><Spinner /> Loading shared build…</Card.Title>
				{/if}
			</Card.Header>
			<Card.Footer class="gap-2">
				{#if liveSlug && liveSyncState === 'error'}
					<Button size="sm" variant="outline" onclick={retrySharing}>Retry</Button>
				{/if}
				<Button size="sm" onclick={openMyDrafts}>Open my drafts</Button>
			</Card.Footer>
		</Card.Root>
	</main>
{:else if (editLinkError && !editLinkConfirmOpen) || (sharingError && workspaceMode === 'snapshot-view' && !snapshotNeedsFrozenResults)}
	<div class="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl">
		<Alert.Root class="shadow-lg">
			<AlertTriangleIcon />
			<Alert.Title>{editLinkError ? 'View only' : 'Shared build notice'}</Alert.Title>
			<Alert.Description>{editLinkError ?? sharingError}</Alert.Description>
			<div class="col-span-full mt-3">
				<Button size="sm" variant="outline" onclick={() => { editLinkError = null; sharingError = null; }}>Dismiss</Button>
			</div>
		</Alert.Root>
	</div>
{/if}

{#if snapshotNeedsFrozenResults && snapshotFrozenSummary && snapshotEnvelope}
	<section
		class={`relative z-40 mx-auto w-full max-w-4xl px-4 ${snapshotFrozenOnly ? 'flex min-h-dvh items-center py-12' : 'pt-6'}`}
		aria-labelledby="frozen-snapshot-title"
	>
		<Card.Root class="snapshot-card w-full shadow-xl">
			<Card.Header>
				<div>
					<p class="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
						Saved snapshot
					</p>
					<Card.Title id="frozen-snapshot-title" class="mt-1 font-display text-2xl font-bold wrap-anywhere">
						{snapshotEnvelope.title}
					</Card.Title>
					<Card.Description class="mt-1">
						{snapshotFrozenSummary.target.label} · saved {new Date(snapshotEnvelope.createdAt).toLocaleString()}
					</Card.Description>
				</div>
				<Card.Action><Badge variant="secondary">Frozen results</Badge></Card.Action>
			</Card.Header>
			<Card.Content class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each [
					['Base', snapshotFrozenSummary.results.base.avg],
					['With buffs', snapshotFrozenSummary.results.buffed.avg],
					['Change A + buffs', snapshotFrozenSummary.results.buffedA.avg],
					['Change B + buffs', snapshotFrozenSummary.results.buffedB.avg]
				] as result (result[0])}
					<div class="rounded-xl border bg-muted/30 p-3">
						<p class="text-xs text-muted-foreground">{result[0]}</p>
						<p class="mt-1 font-display text-xl font-bold tabular-nums">{result[1]}</p>
					</div>
				{/each}
			</Card.Content>
			{#if snapshotCompatibility?.warnings.length}
				<p class="px-6 text-sm text-muted-foreground">
					{snapshotCompatibility.warnings.join(' ')}
				</p>
			{/if}
			<Card.Footer class="flex-wrap gap-2">
				{#if snapshotInputsLoaded}
					<Button variant="outline" onclick={() => scrollToSection('calculator-workspace')}>
						View recalculated stats
					</Button>
				{/if}
				<Button onclick={openMyDrafts}>Open my drafts</Button>
			</Card.Footer>
		</Card.Root>
	</section>
{/if}

{#if workspaceMode !== 'device' && sharedWorkspaceReady}
	<div class="shared-tools fixed inset-x-3 bottom-3 z-50 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-2 rounded-xl border bg-popover/95 p-2 text-popover-foreground shadow-lg backdrop-blur">
		<span class="shared-status" role="status" data-kind={sharingStatus.kind} title={sharingError ?? undefined}>
			{#if sharingStatus.kind === 'syncing'}<Spinner />
			{:else if sharingStatus.kind === 'offline'}<WifiOffIcon />
			{:else if sharingStatus.kind === 'error'}<AlertTriangleIcon />
			{:else if readOnlyWorkspace}<EyeIcon />
			{:else}<CircleCheckIcon />{/if}
			{sharingStatus.label}
		</span>
		{#if (liveSyncState === 'error' || liveUpdatesPaused) && !liveConflict && liveSyncState !== 'offline'}
			<Button size="sm" variant="outline" onclick={retrySharing}>Retry</Button>
		{/if}
		{#if collaborationMode && visibleCollaborationParticipants.length && liveSyncState !== 'offline'}
			<Popover.Root bind:open={collaborationPopoverOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" variant="ghost" aria-label={`Show people in this live build, ${visibleCollaborationParticipants.length} here`}>
							<UsersIcon data-icon="inline-start" />
							{visibleCollaborationParticipants.length} here
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content align="end" side="top" sideOffset={8} class="w-72 rounded-xl p-3">
					<Popover.Header>
						<Popover.Title class="flex items-center gap-2 text-sm">
							<UsersIcon class="size-4 text-primary" />
							People here
						</Popover.Title>
						<Popover.Description class="text-xs">
							Select an editor to jump to the field they’re using.
						</Popover.Description>
					</Popover.Header>
					{#if visibleCollaborationParticipants.length > 0}
						<div role="list" class="flex max-h-72 flex-col gap-1 overflow-y-auto">
							{#each visibleCollaborationParticipants as participant (participant.id)}
								{const canReveal = $derived(participant.target && !(workspaceMode === 'live-view' && participant.target === 'buffs'))}
								<div role="listitem">
									{#if canReveal}
										<Button
											variant="ghost"
											class="h-auto w-full justify-start gap-2 px-2 py-2 text-left"
											onclick={() => revealCollaborationParticipant(participant)}
										>
											{@render collaborationParticipantContent(participant)}
										</Button>
									{:else}
										<div class="flex min-h-9 w-full items-center gap-2 px-2 py-2 text-left">
											{@render collaborationParticipantContent(participant)}
										</div>
									{/if}
								</div>
							{/each}
						</div>
					{:else}
						<p class="text-xs text-muted-foreground">Connecting presence…</p>
					{/if}
				</Popover.Content>
			</Popover.Root>
		{/if}
		<Button size="sm" variant="outline" onclick={openMyDrafts}><FoldersIcon />My drafts</Button>
	</div>
{/if}

{#if liveConflict}
	<div class="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl">
		<Alert.Root variant="destructive" class="shadow-lg">
			<AlertTriangleIcon />
			<Alert.Title>{conflictDetail?.label ?? 'Conflicting edits'}</Alert.Title>
			<Alert.Description>
				{#if conflictDetail}
					<p class="font-medium tabular-nums text-foreground">Your edit {conflictDetail.local} · Shared {conflictDetail.shared}</p>
				{/if}
				{sharingError}
			</Alert.Description>
			<div class="col-span-full mt-3 flex flex-wrap gap-2">
				<Button size="sm" variant="outline" onclick={loadSharedConflictVersion}>Use shared version</Button>
				<Button size="sm" onclick={forkCurrentToDrafts}>Keep a copy</Button>
			</div>
		</Alert.Root>
	</div>
{/if}

{#if hydrated && !snapshotFrozenOnly && (!readOnlyWorkspace || sharedWorkspaceReady)}
<main id="calculator-workspace" class={{ shared: workspaceMode !== 'device', 'read-only': readOnlyWorkspace }}>
	<Tooltip.Provider delayDuration={250}>
		<nav class="tool-rail" aria-label="Calculator tools">
			<button aria-label="Back to top" class="mascot" onclick={() => scrollToSection('calculator-workspace')}>
				<img src={mascot} alt="" width="48" height="48" />
			</button>
			<button aria-current={buildsSharingOpen || equivalenceOpen || screenshotImportOpen ? undefined : 'page'} onclick={() => scrollToSection('calculator-workspace')}>
				<CalculatorIcon /><span>Calc<span class="small-screen">ulate</span></span>
			</button>
			<button aria-label="My builds" aria-haspopup="dialog" aria-expanded={buildsSharingOpen && buildsSharingTab === 'drafts'} onclick={() => openBuilds('drafts')}><FoldersIcon />Builds</button>
			<button aria-label="Stat equivalence" title="Stat values" aria-haspopup="dialog" aria-expanded={equivalenceOpen} onclick={() => equivalenceOpen = true}><ScaleIcon />Values</button>
			{#if !readOnlyWorkspace}
				<button aria-label="Import screenshot" aria-haspopup="dialog" aria-expanded={screenshotImportOpen} onclick={() => screenshotImportOpen = true}><ImagePlusIcon />Import</button>
			{/if}
			<div class="rail-foot">
				<ThemeToggle />
				<Button size="icon" variant="ghost" aria-label="Calculator preferences" aria-haspopup="dialog" aria-expanded={preferencesOpen} title="Preferences" onclick={() => preferencesOpen = true}>
					<SettingsIcon />
				</Button>
			</div>
		</nav>

		<header class="topbar">
			<div class="page-width topbar-inner">
				<button class="brand" aria-label="LaTale Damage Calculator, back to top" onclick={() => scrollToSection('calculator-workspace')}>
					<img src={mascot} alt="" width="30" height="30" /><strong>LaTale</strong> Damage Calculator
				</button>
				{#if !outputVisible}
					<button class="quick-verdict" onclick={() => resultOpen = true} aria-label="View damage breakdown">
						<span><CrownIcon /> {results.value}</span>
						{#each results.bars as bar (bar.id)}
							<span data-panel={bar.id}>{bar.id.toUpperCase()} {bar.value}</span>
						{/each}
					</button>
				{/if}
				<span class="save-status" role={sharedWorkspaceReady ? undefined : "status"}>
					{#if sharingStatus.kind === 'saved' || sharingStatus.kind === 'synced'}<CircleCheckIcon />
					{:else if sharingStatus.kind === 'error'}<AlertTriangleIcon />
					{:else if sharingStatus.kind === 'read-only'}<EyeIcon />{/if}
					{sharingStatus.label}
				</span>
				<Button class="share-build" aria-label="Share build" aria-haspopup="dialog" aria-expanded={buildsSharingOpen && buildsSharingTab === 'share'} onclick={() => openBuilds('share')}>
					<Share2Icon /><span>Share</span>
				</Button>
				<button class="small-screen mobile-menu" aria-label="Calculator preferences" aria-haspopup="dialog" aria-expanded={preferencesOpen} onclick={() => preferencesOpen = true}><MenuIcon /></button>
			</div>
		</header>

		<div class="page-width">
			<div class="build-title-row">
				{#if readOnlyWorkspace}
					<h1 class="build-title"><span title={displayedBuildTitle}>{displayedBuildTitle}</span></h1>
				{:else if titleAction}
					<form class="title-form" onsubmit={(event) => { event.preventDefault(); finishTitleEdit(); }}>
						<Input id="build-name" aria-label="Build name" bind:value={newTitle} maxlength={MAX_LOCAL_BUILD_NAME_LENGTH}
							onkeydown={(event) => { if (!event.isComposing && event.key === 'Escape') finishTitleEdit(false); }} />
						<Button type="submit" size={titleAction === 'new' ? 'default' : 'icon'} aria-label={titleAction === 'new' ? 'Create build' : 'Save name'} disabled={!newTitle.trim()}>
							{#if titleAction === 'new'}Create{:else}<CheckIcon />{/if}
						</Button>
						<Button variant="outline" size="icon" aria-label={titleAction === 'new' ? 'Cancel new build' : 'Cancel rename'} onclick={() => finishTitleEdit(false)}><XIcon /></Button>
					</form>
				{:else}
					<h1>
						<Menu.Root>
							<Menu.Trigger id="build-actions" aria-label={`Build options, ${displayedBuildTitle}`} class="build-title">
								<span title={displayedBuildTitle}>{displayedBuildTitle}</span><ChevronDownIcon />
							</Menu.Trigger>
							<PocketMenu align="start" class="w-64">
								<Menu.Item id="rename-build" onSelect={() => startTitleEdit('rename')}>
									<PencilIcon /> Rename build
								</Menu.Item>
								{#if workspaceMode === 'device'}
									<Menu.Item onSelect={() => startTitleEdit('new')}><PlusIcon /> New build</Menu.Item>
								{/if}
								<Menu.Item onSelect={() => openBuilds('drafts')}>
									<FoldersIcon /> My builds <span class="menu-count">{buildSummaries.length}</span>
								</Menu.Item>
								{#if workspaceMode === 'device'}
									{#if recentBuilds.length}
										<Menu.Separator />
										<Menu.Group>
											<Menu.GroupHeading class="menu-caption">Switch to</Menu.GroupHeading>
											{#each recentBuilds as build (build.id)}
												<Menu.Item class="recent-build" onSelect={() => openLocalBuild(build.id)}>
													{#if build.classPreset}
														<ClassPortrait art={getClassArt(build.classPreset)} />
													{:else}
														<img src={mascot} alt="" width="28" height="28" />
													{/if}
													<span class="truncate">{build.name}</span>
												</Menu.Item>
											{/each}
										</Menu.Group>
									{/if}
									<Menu.Separator />
									<Menu.Item class="recent-build" onSelect={loadExample}>
										<ClassPortrait art={getClassArt('Rainia')} /> Open example build
									</Menu.Item>
								{/if}
							</PocketMenu>
						</Menu.Root>
					</h1>
				{/if}
				{#if workspaceMode === 'device' || canForkSharedWorkspace}
					<Button variant={readOnlyWorkspace ? 'default' : 'outline'} class="copy-build"
						aria-label={sharedWorkspaceReady ? 'Save a copy' : 'Duplicate build'} onclick={copyCurrent}>
						{#if sharedWorkspaceReady}<GitForkIcon />{:else}<CopyIcon />{/if}
						<span class="desktop-copy">{sharedWorkspaceReady ? 'Save a copy' : 'Duplicate build'}</span>
						<span class="small-screen">{sharedWorkspaceReady ? 'Save a copy' : 'Copy'}</span>
					</Button>
				{/if}
			</div>
			<div class={['build-controls', { 'long-preset': (selectedClassPreset?.length ?? 0) > 11 }]}>
				<div class="class-control relative" data-collaboration-target={parameterCollaborationTarget('class-preset')}>
					{@render collaborationFieldMarker(parameterCollaborationTarget('class-preset'))}
					<Popover.Root bind:open={classPresetOpen}>
						<Popover.Trigger>
							{#snippet child({ props })}
								<Button
									{...props} {@attach classPresetTriggerAttachment}
									id="class-preset" disabled={readOnlyWorkspace} variant="ghost" role="combobox"
									aria-label={`Class preset: ${selectedClassPreset ?? 'choose class'}`}
									aria-expanded={classPresetOpen}
								>
									{#if selectedClassArt.label === 'Rainia'}<UmbrellaIcon />{:else}<SwordsIcon />{/if}
									<span class="class-name" title={selectedClassPreset ?? 'Choose class'}>
										<span>{selectedClassPreset ? selectedClassArt.label : 'Class'}</span>
										{#if classVariant}<small>{classVariant}</small>{/if}
									</span>
									{#if classPresetCustomized}<Badge variant="secondary">Edited</Badge>{/if}
									<ChevronDownIcon data-icon="inline-end" />
								</Button>
							{/snippet}
						</Popover.Trigger>
						<Popover.Content
							align="start" sideOffset={8} class="w-80 max-w-[calc(100vw-2rem)] gap-0 p-1"
							onOpenAutoFocus={(event) => {
								if (touch.current) {
									event.preventDefault();
									document.getElementById('class-options')?.focus({ preventScroll: true });
								}
							}}
							data-collaboration-target={parameterCollaborationTarget('class-preset')}
						>
							<Command.Root id="class-options" tabindex={-1} label="Class presets" value={selectedClassPreset ?? ''} loop>
								<Command.Input placeholder="Search classes…" />
								<Command.List class="max-h-[min(44dvh,22rem)] overscroll-contain">
									<Command.Empty>No matching classes</Command.Empty>
									<Command.Group>
										{#each Object.keys(CLASS_PRESETS) as preset (preset)}
											<Command.Item
												value={preset}
												class="[&_.cn-command-item-indicator]:hidden"
												data-selected-class={selectedClassPreset === preset ? '' : undefined}
												onSelect={() => selectClassPreset(preset)}
											>
												<ClassPortrait art={getClassArt(preset)} />
												<span class="min-w-0 flex-1 truncate">{preset}</span>
												{#if selectedClassPreset === preset}<CheckIcon />{/if}
											</Command.Item>
										{/each}
									</Command.Group>
								</Command.List>
							</Command.Root>
							<p class="border-t px-3 py-2 text-xs text-muted-foreground">Sets skill factors and attack weights. Your stats stay the same.</p>
						</Popover.Content>
					</Popover.Root>
					<span class="sr-only" aria-live="polite">{classPresetStatus}</span>
				</div>
				<div class="target-control relative" data-collaboration-target={parameterCollaborationTarget('target')}>
					{@render collaborationFieldMarker(parameterCollaborationTarget('target'))}
					<Select.Root type="single" items={targetItems} value={calculator.settings.target} disabled={readOnlyWorkspace}
						onValueChange={(target) => { if (isTargetKey(target)) calculator.settings.target = target; }}>
						<Select.Trigger id="target" aria-label={`Target: ${targetName}`}>
							<TargetIcon /><span class="truncate">{targetName}</span><ChevronDownIcon />
						</Select.Trigger>
						<Select.Portal>
							<Select.Content class="pocket-menu w-64" align="start" sideOffset={7} collisionPadding={10}>
								<Select.Viewport>
									<Select.Group>
										<Select.GroupHeading class="menu-caption">Target</Select.GroupHeading>
										{#each targetItems as target (target.value)}
											<Select.Item value={target.value} label={target.label}>
												<span class="target-tier">{target.level}</span>
												{target.label}
												{#if calculator.settings.target === target.value}<CheckIcon class="ml-auto" />{/if}
											</Select.Item>
										{/each}
									</Select.Group>
								</Select.Viewport>
							</Select.Content>
						</Select.Portal>
					</Select.Root>
				</div>
				<button class={['buffs-button', { excluded: !buffed }]} aria-label={`Buffs, ${activeBuffCount} active`} aria-haspopup="dialog" aria-expanded={readOnlyWorkspace ? auditOpen : buffsOpen} onclick={openBuffsSheet}>
					<FlaskConicalIcon /><span>Buffs</span><b>{activeBuffCount}</b>
				</button>
				<button aria-label="Combat settings" aria-haspopup="dialog" aria-expanded={combatOpen} class="combat-button" onclick={() => combatOpen = true}>
					<SlidersHorizontalIcon /><span>Combat</span>
				</button>
			</div>

			<div class="workspace">
				<section id="stats" class={['stats-panel', { compact }]} data-collaboration-target="workbench" aria-label="Character stats">
					<div class="table-actions">
						{#if searchOpen}
							{const count = $derived(groups.reduce((sum, group) => sum + group.keys.length, 0))}
							<div class="search-line">
								<SearchIcon />
								<input id="stat-search" type="search" placeholder="Find a stat" aria-label="Find a stat" autocomplete="off" enterkeyhint="go" bind:value={search}
									onkeydown={(event) => {
										if (event.isComposing) return;
										if (event.key === 'Escape') { event.preventDefault(); toggleSearch(); }
										if (event.key === 'Enter') document.querySelector<HTMLInputElement>('.stat-row input')?.focus();
									}} />
								<span class="search-count" role="status">
									{count} {count === 1 ? 'stat' : 'stats'}
								</span>
							</div>
						{:else}
							<div class="filters">
								<button aria-pressed={!comparisonOnly} onclick={() => comparisonOnly = false}>All stats</button>
								<button aria-pressed={comparisonOnly} onclick={() => comparisonOnly = true}>Edited <b>{editedKeys.length}</b></button>
							</div>
						{/if}
						{@render collaborationPanelMarker('workbench')}
						<div class="table-buttons">
							<Button id="toggle-search" variant="ghost" size="icon" aria-label={searchOpen ? 'Close search' : 'Search stats'} title={searchOpen ? 'Close search (Esc)' : 'Search stats (/)'} onclick={toggleSearch}>
								{#if searchOpen}<XIcon />{:else}<SearchIcon />{/if}
							</Button>
							<Separator orientation="vertical" />
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<Button {...props} size="icon" variant="ghost" aria-label="Swap A and B" disabled={readOnlyWorkspace || (!hasAChanges && !hasBChanges)} onclick={swapPanels}>
											<ArrowLeftRightIcon />
										</Button>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content>Swap A and B</Tooltip.Content>
							</Tooltip.Root>
							<Menu.Root>
								<Menu.Trigger disabled={readOnlyWorkspace}>
									{#snippet child({ props })}
										<Button {...props} variant="ghost" size="icon" aria-label="More stat actions" title="More stat actions">
											<EllipsisIcon />
										</Button>
									{/snippet}
								</Menu.Trigger>
								<PocketMenu class="w-56">
									{#each ['a', 'b'] as const as id (id)}
										{const other = $derived(id === 'a' ? 'b' : 'a')}
										<Menu.Item disabled={id === 'a' ? !hasAChanges : !hasBChanges} onSelect={() => replaceColumn(other, id)}>
											<CopyIcon /> Copy {id.toUpperCase()} to {other.toUpperCase()}
											<span class="menu-gems"><ChangeGem side={id} /><ArrowRightIcon /><ChangeGem side={other} /></span>
										</Menu.Item>
									{/each}
									<Menu.Separator />
									{#each ['a', 'b'] as const as id (id)}
										<Menu.Item disabled={id === 'a' ? !hasAChanges : !hasBChanges} onSelect={() => replaceColumn(id)}>
											<EraserIcon /> Clear {id.toUpperCase()} <span class="menu-gems"><ChangeGem side={id} /></span>
										</Menu.Item>
									{/each}
									<Menu.Separator />
									<Menu.Item onSelect={() => tipsOpen = true}><KeyboardIcon /> Input tips</Menu.Item>
									<Menu.Item class="danger" onSelect={() => resetOpen = true}><RotateCcwIcon /> Reset build</Menu.Item>
								</PocketMenu>
							</Menu.Root>
						</div>
					</div>
					{#if workbenchApplyNotice}
						<div class="workbench-notice" role="status">
							<span>{workbenchApplyNotice}</span>
							{#if canUndoColumn}
								<Button size="sm" variant="outline" onclick={undoColumnChange}>Undo</Button>
							{/if}
							<Button size="icon-sm" variant="ghost" aria-label="Dismiss notice" onclick={clearWorkbenchApplyNotice}><XIcon /></Button>
						</div>
					{/if}
					<div class="stat-table">
						<div class="table-head stat-grid">
							<span class="stat-header">Stat</span>
							{#each panels as panel (panel.id)}
								<div class="column-head" data-panel={panel.id}>
									{#if panel.id !== 'base'}<ChangeGem side={panel.id} />{/if}
									{panel.id === 'base' ? 'Base stats' : panel.label}
									{@render mobilePanelPresence(panel.id)}
								</div>
							{/each}
							<div class="impact-head">
								Impact
								{@render help('Stat impact', 'The average damage gain from this stat alone. When you edit both changes, the larger gain is shown in its column color.')}
							</div>
						</div>
						{#each groups as group (group.label)}
							{#if group.label !== 'Core stats' && !searchOpen && !comparisonOnly}
								<button class="stat-category" aria-expanded={!group.collapsed} onclick={() => {
									collapsed = group.collapsed ? collapsed.filter(name => name !== group.label) : [...collapsed, group.label];
								}}>
									{group.label} <ChevronDownIcon />
								</button>
							{/if}
							{#if !group.collapsed}
								{#each group.keys as key (key)}
									<div class="stat-grid stat-row">
										<div class="stat-name">{statLabels[key]}</div>
										{#each panels as panel (panel.id)}
											<div class="stat-pair" data-panel={panel.id}>
												{@render statInput(panel.id, panel.stats, key, 0)}
												{#if !PERCENTLESS_STATS.has(key)}
													{@render statInput(panel.id, panel.stats, key, 1)}
												{/if}
											</div>
										{/each}
										{@render workbenchImpactCell(workbenchImpactByKey[key])}
									</div>
								{/each}
							{/if}
						{:else}
							<div class="no-edits">
								{#if query}
									<SearchIcon /><strong>No matching stats</strong>
									<p>Try a different name or show all stats.</p>
								{:else}
									<div class="flex gap-1"><ChangeGem side="a" /><ChangeGem side="b" /></div>
									<strong>No changes yet</strong>
									<p>Enter a gain or loss in A or B to see it here.</p>
								{/if}
								<div class="flex flex-wrap justify-center gap-2">
									<Button variant="outline" onclick={resetFilters}>Show all stats</Button>
									{#if !query && workspaceMode === 'device'}
										<Button onclick={loadExample}><UmbrellaIcon /> Try example</Button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
					<div class="table-foot">
						<button onclick={() => tipsOpen = true}><KeyboardIcon /> Input tips</button>
						<button onclick={() => resultOpen = true}>View damage breakdown</button>
					</div>
				</section>
				<DamageReport {observeOutput} art={selectedClassArt} view={results} {report} comparingBoth={changedA && changedB} bind:buffed bind:open={resultOpen}
					showBuffs={readOnlyWorkspace ? undefined : openBuffsSheet} showAudit={() => auditOpen = true} />
			</div>
			<footer class="app-footer">
				<span>LaTale Damage Calculator</span>
				<a href="https://www.latale.com/media/fansitekit/view/20?page=1" target="_blank" rel="external noreferrer">Art by LaTale</a>
			</footer>
		</div>

		{#if touch.current && focusedField && !readOnlyWorkspace}
			<StatEditBar field={focusedField} label={statLabels[focusedField.key]}
				{previousId} {nextId} onMove={moveStatFocus} onSign={toggleSign}
				onDone={() => document.getElementById(focusedStatInput)?.blur()} />
		{/if}
	</Tooltip.Provider>
</main>
{/if}

<PreferencesSheet
	bind:open={preferencesOpen} {compact} status={sharingStatus.label ?? displayedBuildTitle} onDensity={setDensity}
	backup={readOnlyWorkspace ? undefined : () => openBuilds('backup')}
	tips={() => tipsOpen = true}
	results={() => resultOpen = true}
	audit={() => auditOpen = true}
	importStats={workspaceMode === 'live-edit' ? () => screenshotImportOpen = true : undefined}
	values={workspaceMode !== 'device' ? () => equivalenceOpen = true : undefined}
/>

<TipsSheet bind:open={tipsOpen} />

<Sheet.Root bind:open={combatOpen}>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
		<PocketHeader title="Combat" character={selectedClassPreset ?? 'Blade Master'}>{combatContext}</PocketHeader>
		<div id="parameters" data-collaboration-target="parameters" class="mx-(--sheet-pad) border-t-2 border-foreground pt-5 pb-6" inert={readOnlyWorkspace}>
			<div class="mb-5 flex items-center gap-2">
				<h3 class="font-display text-xl font-semibold">Damage factors</h3>
				{@render collaborationPanelMarker('parameters')}
				<Menu.Root>
					<Menu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="secondary" size="sm" class="preset-options ml-auto">
								{activeFactorPreset?.label ?? 'Presets'} <ChevronDownIcon data-icon="inline-end" />
							</Button>
						{/snippet}
					</Menu.Trigger>
					<PocketMenu class="w-72">
						{#if selectedClassPreset}
							{const name = $derived(selectedClassPreset)}
							<Menu.Item disabled={!classPresetCustomized} onSelect={() => calculator.settings = applyClassPreset(calculator.settings, name)}>
								<RotateCcwIcon /> Restore {selectedClassArt.label} preset
							</Menu.Item>
							<Menu.Separator />
						{/if}
						<Menu.Group>
							<Menu.GroupHeading class="menu-caption flex justify-between">Preset <span>Skill factor</span></Menu.GroupHeading>
							{#each QUICK_FACTOR_PRESETS as preset (preset.label)}
								<Menu.Item onSelect={() => calculator.settings = applyQuickPreset(calculator.settings, preset)}>
									{preset.label}
									{#if activeFactorPreset === preset}<CheckIcon />{/if}
									<span class="ml-auto font-mono text-xs text-muted-foreground">{preset.values.aF.toLocaleString('en-US')}</span>
								</Menu.Item>
							{/each}
						</Menu.Group>
					</PocketMenu>
				</Menu.Root>
			</div>
			<div class="settings-body">
				<Field.Group class="grid grid-cols-3 gap-3">
					{#each factors as factor (factor.key)}
						<Field.Field class="relative gap-2" data-collaboration-target={parameterCollaborationTarget(factor.target)}>
							{@render collaborationFieldMarker(parameterCollaborationTarget(factor.target))}
							<Field.Label for={factor.id}>{factor.label}</Field.Label>
							<Input id={factor.id} step="any" type="number" bind:value={calculator.settings[factor.key]} class="text-right tabular-nums" />
						</Field.Field>
					{/each}
				</Field.Group>
				<Separator />
				<div class="flex flex-col gap-3">
					<div class="mb-1 flex items-center gap-2">
						<h3 class="font-display text-xl font-semibold">Damage weights</h3>
						{@render help('Damage weights', 'Boss weight sets the split between normal enemies and bosses. Summon weight sets the split between direct and summon attacks. Back and melee bonuses share one weight. Minimum damage sets how much of the damage range to average in.')}
					</div>
					{@render sliderControl('Boss', calculator.settings.bossWeight, 'bossWeight', 0, 1, 0.025)}
					{@render sliderControl('Summon', calculator.settings.summonWeight, 'summonWeight', 0, 1, 0.025)}
					{@render sliderControl('Back / melee', calculator.settings.backWeight, 'backWeight', 0, 1, 0.025)}
					{@render binaryWeightControl('Minimum damage', calculator.settings.minWeight, 'minWeight', [0, 0.5])}
				</div>
			</div>
		</div>
		<Sheet.Footer class="sticky bottom-0 mt-auto flex-row items-center justify-between border-t bg-popover px-5 py-4">
			<div class="flex flex-col gap-1">
				<span class="text-xs text-muted-foreground">{results.heading} · {results.label}</span>
				<strong class="font-display text-2xl font-bold tracking-tight tabular-nums">{results.value}</strong>
				{#if results.hasChanges}
					<div class="combat-gains">
						{#each results.bars as bar (bar.id)}
							<span data-panel={bar.id}><ChangeGem side={bar.id} />{bar.id.toUpperCase()} {bar.value}</span>
						{/each}
					</div>
				{/if}
			</div>
			<Button onclick={() => combatOpen = false}>Done</Button>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>

<AlertDialog.Root bind:open={resetOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Reset this build?</AlertDialog.Title>
			<AlertDialog.Description>
				“{displayedBuildTitle}” will return to its default stats, buffs and combat settings. Both changes will be cleared.
				{#if workspaceMode === 'live-edit'}Everyone using this build will see the reset.{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" onclick={resetAll}>Reset build</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<BuffsSheet
	{statLabels}
	bind:open={buffsOpen}
	selected={calculator.selectedBuffs}
	activeCount={activeBuffCount}
	average={compactDamage(report.raw.buffed.avg)}
	gain={formatDisplayIncrease(report.raw.buffIncrease.avg)}
	onChange={setBuffs}
	onOpenChange={handleBuffsOpenChange}
>
	{#snippet marker()}{@render collaborationPanelMarker('buffs')}{/snippet}
</BuffsSheet>

<ValuesSheet bind:open={equivalenceOpen} bind:buffed {calculator} {statLabels} context={combatContext} />

<StatsSheet bind:open={auditOpen} {report} {statLabels} context={combatContext} count={activeBuffCount} />

<ScreenshotImportSheet
	bind:open={screenshotImportOpen}
	baseStats={calculator.stats}
	buildName={displayedBuildTitle}
	onApply={applyScreenshotImportResult}
/>

<GearSheet
	bind:open={gearImportOpen} candidate={pendingGearImport} remaining={pendingGearImports.length}
	{statLabels} {results} replace={replaceChangeWithPendingGearImport} cancel={cancelPendingGearImports}
/>

<BuildsSharingSheet
	bind:open={buildsSharingOpen}
	bind:recoveryDialogOpen
	bind:activeTab={() => buildsSharingTab, selectBuildsTab}
	builds={buildSummaries}
	buildName={displayedBuildTitle}
	activeBuildId={workspaceMode === 'device' ? localLibrary.activeBuildId : liveLocalBuildId}
	{backupNotice}
	mode={workspaceMode}
	liveShare={liveShareSummary}
	{snapshotUrl}
	{recoveryPhrase}
	recoveredLiveShares={recoveredLiveShareSummaries}
	{recoveredLiveSharesStatus}
	{recoveredLiveSharesError}
	status={sharingStatus}
	{backupError}
	onClearBackup={clearBackupStatus}
	error={sharingError ?? storageError}
	onSelectBuild={openLocalBuild}
	onCreateBuild={createDeviceBuild}
	onRenameBuild={renameDeviceBuild}
	onDuplicateBuild={duplicateDeviceBuild}
	onDeleteBuild={deleteDeviceBuild}
	onResetBuild={resetDeviceBuild}
	onCreateSnapshot={readOnlyWorkspace && !canForkSharedWorkspace ? undefined : createSnapshotLink}
	onCreateLiveShare={workspaceMode === 'device' ? createCurrentLiveShare : undefined}
	onPinLiveShare={pinCurrentLiveShare}
	onRotateEditLink={rotateCurrentEditLink}
	onStopLiveShare={stopCurrentLiveShare}
	onExportCurrent={exportCurrentBuild}
	onExportLibrary={exportBuildLibrary}
	onImportBackup={requestBackupImport}
	onRefreshRecoveredLiveShares={jazzAuth.configured ? refreshRecoveredLiveShares : undefined}
	onAttachRecoveredLiveShare={jazzAuth.configured ? attachRecoveredLiveShareToDevice : undefined}
	onRevealRecoveryPhrase={jazzAuth.configured ? revealRecoveryPhrase : undefined}
	onRestoreIdentity={jazzAuth.configured ? restoreLiveShareIdentity : undefined}
	onAcknowledgeRecoveryPhrase={acknowledgeRecoveryPhrase}
	onForkToDrafts={canForkSharedWorkspace ? forkCurrentToDrafts : undefined}
	onOpenDrafts={readOnlyWorkspace ? openMyDrafts : undefined}
	onRetry={retryPersistence}
/>

<AlertDialog.Root bind:open={() => editLinkConfirmOpen, handleEditLinkDialogChange}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Edit shared build?</AlertDialog.Title>
			<AlertDialog.Description>
				Your edits to “{displayedBuildTitle}” will be visible to everyone with the link. Choose View only to explore it or save a private copy.
			</AlertDialog.Description>
		</AlertDialog.Header>
		{#if editLinkError}<p role="alert" class="text-sm text-destructive">{editLinkError}</p>{/if}
		<AlertDialog.Footer>
			<AlertDialog.Cancel disabled={acceptingEdit}>View only</AlertDialog.Cancel>
			<Button disabled={acceptingEdit} onclick={acceptEditLink}>
				{acceptingEdit ? 'Opening…' : 'Open for editing'}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

{#snippet collaborationParticipantContent(participant: CollaborationParticipant)}
	<span
		class="size-2.5 shrink-0 rounded-full ring-2 ring-background"
		style:background-color={participant.color}
	></span>
	<span class="min-w-0 flex-1">
		<span class="block truncate text-xs font-medium">
			{participantDisplayName(participant)}
			{#if participant.role === 'creator'} · Owner{/if}
		</span>
		<span class="block truncate text-xs font-normal text-muted-foreground">
			{participantActivity(participant)}
		</span>
	</span>
	{#if participant.mode === 'view'}
		<EyeIcon data-icon="inline-end" class="shrink-0 text-muted-foreground" />
	{:else}
		<PencilIcon data-icon="inline-end" class="shrink-0 text-muted-foreground" />
	{/if}
{/snippet}

{#snippet collaborationPanelMarker(target: CollaborationTarget)}
	{const collaborators = $derived(remoteCollaboratorsForSurface(target))}
	{#if collaborators.length > 0}
		<span aria-hidden="true" class="pointer-events-none flex items-center gap-1.5 text-xs text-muted-foreground">
			<span class="flex -space-x-1">
				{#each collaborators.slice(0, 3) as participant (participant.id)}
					<span
						class="size-2 rounded-full ring-1 ring-card"
						style:background-color={participant.color}
					></span>
				{/each}
			</span>
			<span class="hidden sm:inline">
				{collaborators[0].alias}{collaborators.length > 1 ? ` +${collaborators.length - 1}` : ''}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet collaborationFieldMarker(target: CollaborationTarget)}
	{const collaborators = $derived(remoteCollaboratorsForTarget(target))}
	{#if collaborators.length > 0}
		<div aria-hidden="true" class="pointer-events-none absolute inset-0 z-20 rounded-sm motion-reduce:transition-none">
			<span
				class="absolute inset-0 rounded-sm"
				style={`box-shadow: inset 0 0 0 2px ${collaborators[0].color};`}
			></span>
			<span
				class="absolute -left-0.5 inset-y-1 w-1 rounded-full shadow-sm"
				style:background-color={collaborators[0].color}
			></span>
			<span class="absolute left-1 top-1 flex -space-x-0.5">
				{#each collaborators.slice(0, 3) as participant (participant.id)}
					<span
						class="size-1.5 rounded-full ring-1 ring-background"
						style:background-color={participant.color}
					></span>
				{/each}
			</span>
			<span
				class="absolute -right-0.5 -top-2 hidden max-w-28 items-center gap-1 rounded-full border bg-popover/95 px-1.5 py-0.5 text-xs font-medium leading-none text-popover-foreground shadow-sm md:flex"
				style:border-color={collaborators[0].color}
			>
				<span class="truncate">{collaborators[0].alias}</span>
				{#if collaborators.length > 1}<span>+{collaborators.length - 1}</span>{/if}
			</span>
		</div>
	{/if}
{/snippet}

{#snippet mobilePanelPresence(panelId: WorkbenchPanelId)}
	{const collaborators = $derived(remoteCollaboratorsForPanel(panelId))}
	{#if collaborators.length > 0}
		<span aria-hidden="true" class="ml-1 inline-flex items-center -space-x-0.5">
			{#each collaborators.slice(0, 3) as participant (participant.id)}
				<span
					class="size-1.5 rounded-full ring-1 ring-background"
					style:background-color={participant.color}
				></span>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet help(label: string, description: string)}
	<Popover.Root>
		<Popover.Trigger>
			{#snippet child({ props })}
				<button {...props} type="button" class="help" aria-label={label}><InfoIcon /></button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content sideOffset={5} class="w-72 max-w-[calc(100vw-2rem)] gap-1.5">
			<Popover.Title>{label}</Popover.Title>
			<Popover.Description>{description}</Popover.Description>
		</Popover.Content>
	</Popover.Root>
{/snippet}

{#snippet statInput(panelId: WorkbenchPanelId, stats: UiStats, key: StatKey, index: 0 | 1)}
	{const inputId = $derived(statInputId(panelId, key, index))}
	{const collaborationFieldTarget = $derived(statCollaborationTarget(panelId, key, index))}
	{const state = $derived(inputState(panelId, stats[key][index], inputId, index))}
	{const cellImpact = $derived(cellImpactFor(panelId, key, index))}
	{const label = $derived(`${panelLabel(panelId)} ${statLabels[key]} ${index === 0 ? 'flat' : 'percent'}`)}
	{const valueHint = $derived(state.displayValue ? ` · ${state.displayValue}${index === 1 ? '%' : ''}` : '')}
	{const positiveDraft = $derived(state.focused && panelId !== 'base' && Number(cleanNumericText(state.draftValue)) > 0 && !state.draftValue.includes('+'))}
	<div
		class="stat-cell"
		data-filled={state.filled}
		data-percent={index === 1}
		data-long={state.displayValue.length > (index === 1 ? 5 : 9)}
		data-invalid={state.invalid}
		data-collaboration-target={collaborationFieldTarget}
	>
		{@render collaborationFieldMarker(collaborationFieldTarget)}
		<Input
			id={inputId}
			type="text"
			readonly={readOnlyWorkspace}
			inputmode="decimal"
			enterkeyhint={neighborId({ panelId, key, index }, visibleKeys, 1) ? 'next' : 'done'}
			autocomplete="off"
			placeholder={state.focused ? '' : '–'}
			value={state.draftValue}
			aria-label={label}
			aria-invalid={state.invalid}
			aria-describedby={state.invalid ? `${inputId}-error` : undefined}
			title={label + valueHint + (cellImpact ? ` · Average gain ${formatDisplayIncrease(cellImpact.value)}` : '')}
			class={state.showDisplayOverlay ? 'formatted' : ''}
			onfocus={(event) => focusStatInput({ panelId, key, index }, event)}
			onblur={blurStatInput}
			onkeydown={handleStatKeydown}
			onpaste={(event) => !readOnlyWorkspace && handleStatPaste(event, stats, key, index, inputId)}
			oninput={(event) => setStat(stats, key, index, inputId, inputValue(event))}
		/>
		{#if state.focused && !state.invalid && panelId !== 'base'}
			<span class="entry-frame" aria-hidden="true">{positiveDraft ? '+' : ''}<span>{state.draftValue}</span></span>
		{:else if state.showDisplayOverlay}
			<span class="numeric-overlay" aria-hidden="true">{state.displayValue}</span>
		{/if}
		{#if state.showPercentSuffix}
			<span class="suffix" aria-hidden="true">%</span>
		{/if}
		{#if state.invalid}
			<span id={`${inputId}-error`} class="cell-error">Enter a number</span>
		{/if}
		{#if state.hasContent && !readOnlyWorkspace}
			<button type="button" tabindex="-1" aria-label={`Clear ${label}`} class="clear-cell"
				onclick={() => clearStatValue(stats, panelId, key, index)}>
				<XIcon />
			</button>
		{/if}
	</div>
{/snippet}

{#snippet workbenchImpactCell(row: WorkbenchImpactRow)}
	{const hasA = $derived(calculator.statsA[row.key].some(isNonZeroValue))}
	{const hasB = $derived(calculator.statsB[row.key].some(isNonZeroValue))}
	{const side = $derived(hasA && hasB ? row.winner : hasA ? 'a' : 'b')}
	<div class="impact-cell">
		{#if row.hasInput}
			<span data-panel={side} title={`A ${formatDisplayIncrease(row.aImpact)} · B ${formatDisplayIncrease(row.bImpact)}`}>
				{#if side === 'tie'}Even{:else}
					<span class="sr-only">Change {side.toUpperCase()} </span>
					{formatDisplayIncrease(side === 'a' ? row.aImpact : row.bImpact)}
				{/if}
			</span>
		{:else}<span aria-label="No change">—</span>{/if}
	</div>
{/snippet}

{#snippet binaryWeightControl(
	label: string,
	value: number,
	key: 'minWeight',
	options: number[]
)}
	<fieldset
		class="relative flex flex-col"
		data-collaboration-target={weightCollaborationTarget(key)}
	>
		{@render collaborationFieldMarker(weightCollaborationTarget(key))}
		<legend class="mb-2 text-sm font-medium">{label}</legend>
		<div class="grid grid-cols-2 rounded-md bg-muted p-1 dark:bg-background">
			{#each options as option (option)}
				<label
					class={`relative flex h-8 cursor-pointer items-center justify-center rounded-sm text-xs font-medium tabular-nums transition-all has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30 ${
						value === option
							? 'bg-card text-primary shadow-sm'
							: 'text-muted-foreground hover:text-foreground'
					}`}
				>
					<input
						type="radio"
						name={`parameter-${key}`}
						value={option}
						checked={value === option}
						onchange={() => updateSlider(key, option)}
						class="sr-only"
					/>
					{formatPercent(option)}
				</label>
			{/each}
		</div>
	</fieldset>
{/snippet}

{#snippet sliderControl(
	label: string,
	value: number,
	key: 'summonWeight' | 'backWeight' | 'bossWeight',
	min: number,
	max: number,
	step: number
)}
	<div
		class="weight-slider relative flex flex-col"
		data-collaboration-target={weightCollaborationTarget(key)}
	>
		{@render collaborationFieldMarker(weightCollaborationTarget(key))}
		<div class="flex items-center justify-between gap-2 text-sm">
			<span>{label}</span>
			<span class="weight-value text-sm text-muted-foreground tabular-nums">{formatPercent(value)}</span>
		</div>
		<Slider
			aria-label={label}
			aria-valuetext={formatPercent(value)}
			type="single"
			{min}
			{max}
			{step}
			value={value}
			onValueChange={(next) => updateSlider(key, Number(next))}
		/>
	</div>
{/snippet}
