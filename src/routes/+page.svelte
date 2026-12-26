<svelte:options runes={true} />

<script lang="ts">
	import { afterNavigate, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import CalculatorIcon from '@lucide/svelte/icons/calculator';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import KeyboardIcon from '@lucide/svelte/icons/keyboard';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import UmbrellaIcon from '@lucide/svelte/icons/umbrella';
	import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
	import FoldersIcon from '@lucide/svelte/icons/folders';
	import SearchIcon from '@lucide/svelte/icons/search';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import mascot from '$lib/assets/mascot.png';
	import { damageView, statNames, exampleBuild, compactDamage } from '$lib/calculator/damage-view.js';
	import DamageReport from '$lib/components/damage-report.svelte';
	import ChangeGem from '$lib/components/change-gem.svelte';
	import StatEditBar from '$lib/components/stat-edit-bar.svelte';
	import { neighborId, statInputId, statMatches, type StatField } from '$lib/calculator/stat-editor.js';
	import { MediaQuery } from 'svelte/reactivity';
	import { onMount, tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { JazzSvelteProvider } from 'jazz-tools/svelte';
	import { RecoveryPhrase } from 'jazz-tools/passphrase';
	import SwordsIcon from '@lucide/svelte/icons/swords';
	import Share2Icon from '@lucide/svelte/icons/share-2';
	import CrownIcon from '@lucide/svelte/icons/crown';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import InfoIcon from '@lucide/svelte/icons/info';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import ArrowLeftRightIcon from '@lucide/svelte/icons/arrow-left-right';
	import AlertTriangleIcon from '@lucide/svelte/icons/triangle-alert';
	import BadgePercentIcon from '@lucide/svelte/icons/badge-percent';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import EraserIcon from '@lucide/svelte/icons/eraser';
	import GaugeIcon from '@lucide/svelte/icons/gauge';
	import GitForkIcon from '@lucide/svelte/icons/git-fork';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import ScaleIcon from '@lucide/svelte/icons/scale';
	import SlidersHorizontalIcon from '@lucide/svelte/icons/sliders-horizontal';
	import TargetIcon from '@lucide/svelte/icons/target';
	import UsersIcon from '@lucide/svelte/icons/users';
	import XIcon from '@lucide/svelte/icons/x';
	import { getClassArt } from '$lib/calculator/class-art.js';
	import { formatDisplayIncrease, type ComparisonSide } from '$lib/calculator/comparison-view.js';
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
	} from '$lib/calculator/workbench-impact.js';
	import {
		findFirstEmptyChangeTarget,
		LT_GEAR_FRAGMENT_PARAM,
		mergeGearComparisonCandidate,
		parseGearComparisonFragment,
		type ChangeTarget,
		type GearComparisonCandidate
	} from '$lib/calculator/gear-comparison-import.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Command from '$lib/components/ui/command/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import * as Sheet from '$lib/components/ui/sheet/index.js';
	import { Slider } from '$lib/components/ui/slider/index.js';
	import * as Table from '$lib/components/ui/table/index.js';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import BuildsSharingSheet from '$lib/components/builds-sharing-sheet.svelte';
	import LiveBuildPresence from '$lib/components/live-build-presence.svelte';
	import LiveBuildSubscription from '$lib/components/live-build-subscription.svelte';
	import type {
		BuildsSharingMode,
		BuildsSharingTab,
		BuildsSharingStatus,
		BuildSummary,
		LiveShareSummary,
		RecoveredLiveShareSummary,
		RecoveredLiveSharesStatus
	} from '$lib/components/builds-sharing.js';
	import ClassPortrait from '$lib/components/class-portrait.svelte';
	import BuffsSheet from '$lib/components/buffs-sheet.svelte';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Separator } from '$lib/components/ui/separator/index.js';
	import ScreenshotImportSheet from '$lib/components/screenshot-import-sheet.svelte';
	import ThemeToggle from '$lib/components/theme-toggle.svelte';
	import { getJazzAuthContext } from '$lib/jazz-auth-context.js';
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
	} from '$lib/calculator/local-build-library.js';
	import {
		createSnapshotEnvelope,
		decodeSnapshotHash,
		encodeSnapshotHash,
		isSnapshotHash,
		readSnapshotFrozenSummary,
		type SnapshotCompatibility,
		type SnapshotEnvelopeV1
	} from '$lib/calculator/snapshot-codec.js';
	import {
		buildLiveBuildChanges,
		createLiveBuild,
		fetchLiveBuild,
		listLiveBuilds,
		LiveBuildApiError,
		patchLiveBuild,
		redeemLiveBuildEdit,
		rotateLiveBuildEditLink,
		setLiveBuildPinned,
		stopLiveBuild
	} from '$lib/live-builds/client.js';
	import type { LiveBuildResource } from '$lib/live-builds/contracts.js';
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
	} from '$lib/live-builds/collaboration.js';
	import {
		applyClassPreset,
		applyQuickPreset,
		calculateDashboard,
		calculateEquivalenceTables,
		CLASS_PRESETS,
		clearUiStats,
		createDefaultState,
		matchClassPreset,
		normalizeState,
		numericStatsToUi,
		PERCENTLESS_STATS,
		QUICK_FACTOR_PRESETS,
		serializeState,
		STAT_KEYS,
		TARGETS,
		type CalculatorState,
		type EnemyType,
		type SelectedBuffs,
		type StatKey,
		type UiStats
	} from '$lib/calculator/model.js';

	const ENEMY_TYPES: EnemyType[] = ['normal', 'boss'];
	const RECOVERY_ACK_KEY = 'ltdc:jazz-recovery-ack:v1';
	const RECOVERY_CONTINUATION_KEY = 'ltdc:jazz-recovery-continuation:v1';
	const numberFormatter = new Intl.NumberFormat('en-US', {
		maximumFractionDigits: 2
	});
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
	let actionsOpen = $state(false);
	let presetsOpen = $state(false);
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

	const equivalentFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	function equivalentValue(value: string) {
		if (value === 'N/A') return '—';
		return Number.isFinite(Number(value)) ? equivalentFormatter.format(Number(value)) : value;
	}

	function openBuilds(tab: BuildsSharingTab) {
		buildsSharingTab = tab;
		buildsSharingOpen = true;
	}

	async function startTitleEdit(action: 'rename' | 'new') {
		titleOpen = false;
		newTitle = action === 'new' ? 'Untitled build' : displayedBuildTitle;
		titleAction = action;
		await tick();
		document.querySelector<HTMLInputElement>('#build-name')?.select();
	}

	async function finishTitleEdit(save = true) {
		if (save && workspaceMode === 'device' && newTitle.trim()) {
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
	let liveEditBaseEnvelope = $state.raw<SnapshotEnvelopeV1 | null>(null);
	let liveSlug = $state('');
	let liveLocalBuildId = $state<string | null>(null);
	let pendingEditSecret = '';
	let currentEditSecret = $state<string | null>(null);
	let snapshotEnvelope = $state.raw<SnapshotEnvelopeV1 | null>(null);
	let snapshotCompatibility = $state.raw<SnapshotCompatibility | null>(null);
	let snapshotInputsLoaded = $state(false);
	let snapshotUrl = $state<string | null>(null);
	let recoveryPhrase = $state<string | null>(null);
	let recoveredLiveBuilds = $state.raw<LiveBuildResource[]>([]);
	let recoveredLiveSharesStatus = $state<RecoveredLiveSharesStatus>('idle');
	let recoveredLiveSharesError = $state<string | null>(null);
	let storageError = $state<string | null>(null);
	let storageErrorDismissed = $state(false);
	let sharingError = $state<string | null>(null);
	let liveSyncState = $state<'idle' | 'loading' | 'syncing' | 'synced' | 'offline' | 'error'>('idle');
	let liveConflict = $state(false);
	let conflictRemoteBuild = $state.raw<LiveBuildResource | null>(null);
	let backupInput: HTMLInputElement | null = null;
	let lastLocalStateJson = '';
	let lastLocalAutosaveAttemptJson = '';
	let liveSaveTimer: number | null = null;
	let liveSaveInFlight: Promise<void> | null = null;
	let liveSaveRequested = false;
	let liveLinkRotationInProgress = false;
	let liveConnectionGeneration = 0;
	let locationGeneration = 0;
	let activeCollaborationRoom = '';
	let initialWorkspaceLocationHandled = false;
	let workbenchApplyNotice = $state('');
	let undoColumn = $state.raw<{ side: ComparisonSide; previous: UiStats; applied: string } | null>(null);
	const canUndoColumn = $derived(undoColumn && workspaceMode === 'device' &&
		undoColumn.applied === JSON.stringify(undoColumn.side === 'a' ? calculator.statsA : calculator.statsB));
	let workbenchApplyNoticeTimeout: number | null = null;
	let pendingGearImports = $state<GearComparisonCandidate[]>([]);
	let equivalenceTab = $state('damage');
	const touch = new MediaQuery('(pointer: coarse)');
	let focusedField = $state.raw<StatField | null>(null);
	const focusedStatInput = $derived(focusedField
		? statInputId(focusedField.panelId, focusedField.key, focusedField.index)
		: '');
	let collaborationTarget = $state<CollaborationTarget | null>(null);
	let collaborationParticipants = $state.raw<CollaborationParticipant[]>([]);
	let collaborationPopoverOpen = $state(false);
	let draftStatInputs = $state.raw<Record<string, string>>({});
	let equivalenceValues = $state({ perc: 1, critical: 10 });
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

	const activeLocalBuild = $derived(getActiveLocalBuild(localLibrary));
	const collaborationMode = $derived(
		workspaceMode === 'live-edit' || workspaceMode === 'live-view' ? workspaceMode : null
	);
	const collaborationRole = $derived(
		liveBuild?.role ?? (workspaceMode === 'live-edit' ? 'editor' : 'viewer')
	);
	const visibleCollaborationParticipants = $derived.by(() =>
		collaborationMode
			? collaborationParticipants
				.slice()
				.sort(
					(left, right) =>
						Number(right.isSelf) - Number(left.isSelf) ||
						Number(right.mode === 'edit') - Number(left.mode === 'edit') ||
						left.alias.localeCompare(right.alias)
				)
			: []
	);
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
		snapshotEnvelope?.title ?? liveBuild?.title ?? activeLocalBuild.name
	);
	const buildSummaries = $derived.by(() => {
		const currentLiveBuild = liveBuild;
		return localLibrary.builds.map((build) => ({
			id: build.id,
			name: build.name,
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
		const slug = liveSlug || activeLocalBuild.liveShare?.publicSlug;
		if (!slug) return null;
		const localShare = liveLocalBuildId
			? localLibrary.builds.find((build) => build.id === liveLocalBuildId)?.liveShare
			: undefined;
		const secret = localShare?.publicSlug === slug
			? currentEditSecret ?? localShare.editSecret ?? null
			: null;
		const access = liveBuild?.role === 'creator'
			? 'owner'
			: liveBuild?.role === 'editor' || workspaceMode === 'live-edit'
				? 'editor'
				: 'viewer';
		return {
			access,
			state: liveBuild && liveBuild.expiresAt && new Date(liveBuild.expiresAt).getTime() <= Date.now()
				? 'expired'
				: 'active',
			viewUrl: liveBuildUrl(slug),
			editUrl: secret ? liveBuildUrl(slug, secret) : null,
			pinned: liveBuild?.pinned ?? false,
			expiresAt: liveBuild?.expiresAt,
			lastEditedAt: liveBuild?.lastEditedAt,
			revision: liveBuild?.revision ?? activeLocalBuild.liveShare?.revision
		};
	});
	const sharingStatus = $derived.by((): BuildsSharingStatus => {
		if (workspaceMode === 'snapshot-view') {
			return { kind: 'read-only', label: 'Read-only · Snapshot' };
		}
		if (workspaceMode === 'live-view') {
			return {
				kind: liveSyncState === 'error' ? 'error' : 'read-only',
				label: liveSyncState === 'loading' ? 'Loading shared build' : 'Read-only · Live'
			};
		}
		if (liveSyncState === 'loading') return { kind: 'syncing', label: 'Connecting live share' };
		if (liveSyncState === 'syncing') return { kind: 'syncing', label: 'Syncing' };
		if (liveSyncState === 'offline') {
			return { kind: 'offline', label: 'Offline · saved on this device' };
		}
		if (liveSyncState === 'error') return { kind: 'error', label: "Couldn't sync" };
		if (workspaceMode === 'live-edit') return { kind: 'synced', label: 'Shared · Up to date' };
		if (storageError) return { kind: 'error', label: 'Not saved on this device' };
		return { kind: 'saved', label: 'Saved on this device' };
	});

	const report = $derived(calculateDashboard(calculator));
	const activeClassPreset = $derived(matchClassPreset(calculator.settings));
	const selectedClassPreset = $derived(calculator.selectedClassPreset ?? activeClassPreset ?? null);
	const selectedClassArt = $derived(getClassArt(selectedClassPreset ?? 'Rainia'));
	const classPresetCustomized = $derived(
		Boolean(calculator.selectedClassPreset) && activeClassPreset !== calculator.selectedClassPreset
	);
	const activeFactorPreset = $derived(QUICK_FACTOR_PRESETS.find(({ values }) =>
		(Object.keys(values) as Array<keyof typeof values>).every(key => values[key] === calculator.settings[key])
	));
	const buffedUiStats = $derived(numericStatsToUi(report.buffedStats));
	const activeBuffCount = $derived(countActiveBuffs(calculator.selectedBuffs));
	const buffDeltaRows = $derived(
		STAT_KEYS.map((key) => ({
			key,
			flat: report.buffStats[key][0],
			percent: report.buffStats[key][1]
		})).filter((row) => row.flat !== 0 || row.percent !== 0)
	);
	const changedA = $derived(panelHasMeaningfulChanges(calculator.statsA));
	const changedB = $derived(panelHasMeaningfulChanges(calculator.statsB));
	let comparisonOnly = $state(false);
	let searchOpen = $state(false);
	let search = $state('');
	let collapsed = $state<string[]>([]);
	let titleOpen = $state(false);
	let combatOpen = $state(false);
	let preferencesOpen = $state(false);
	let resultOpen = $state(false);
	let buffed = $state(true);
	let compact = $state(false);
	let tipsOpen = $state(false);

	const results = $derived(damageView(report, buffed, changedA || changedB));
	const equivalence = $derived(calculateEquivalenceTables(calculator, equivalenceValues, buffed));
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
		titleOpen = false;
		const library = addLocalBuild(localLibrary, { name: 'Rain check', state: exampleBuild() });
		persistLocalLibrary(library);
		openLocalBuild(library.activeBuildId);
		buffed = true;
	}

	function copyCurrent() {
		if (workspaceMode !== 'device') return forkCurrentToDrafts();
		duplicateDeviceBuild(localLibrary.activeBuildId);
		showWorkbenchApplyNotice('You’re editing a separate copy.');
	}

	const shortcuts = [
		['Find a stat', '/'],
		['Move down', 'Enter'],
		['Move up', 'Shift + Enter'],
		['Next field', 'Tab'],
		['Previous field', 'Shift + Tab']
	];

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

	afterNavigate(() => {
		if (initialWorkspaceLocationHandled) return;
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
			buildsSharingTab = 'backup';
			buildsSharingOpen = true;
		}
		if (jazzAuth.configured) void refreshRecoveredLiveShares();
		const handleHashChange = () => void initializeWorkspaceFromLocation();
		const handleStorage = (event: StorageEvent) => {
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
		};
		window.addEventListener('hashchange', handleHashChange);
		window.addEventListener('storage', handleStorage);
		return () => {
			window.removeEventListener('hashchange', handleHashChange);
			window.removeEventListener('storage', handleStorage);
		};
	});

	$effect(() => {
		const serialized = serializeState(calculator);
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

	$effect(() => {
		serializeState(calculator);
		if (!hydrated || workspaceMode !== 'live-edit' || !liveBuild || !liveEditBaseEnvelope) {
			return;
		}
		const nextEnvelope = createLiveEnvelope();
		if (buildLiveBuildChanges(liveEditBaseEnvelope, nextEnvelope).length === 0) return;

		if (liveSaveTimer !== null) window.clearTimeout(liveSaveTimer);
		liveSaveTimer = window.setTimeout(() => {
			liveSaveTimer = null;
			void saveLiveBuildNow();
		}, 1500);

		return () => {
			if (liveSaveTimer !== null) {
				window.clearTimeout(liveSaveTimer);
				liveSaveTimer = null;
			}
		};
	});

	$effect(() => {
		return () => {
			if (workbenchApplyNoticeTimeout !== null) {
				window.clearTimeout(workbenchApplyNoticeTimeout);
			}
			if (liveSaveTimer !== null) window.clearTimeout(liveSaveTimer);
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
			liveEditBaseEnvelope = null;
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
			liveSlug = sharedSlug;
			liveBuild = null;
			liveEditBaseEnvelope = null;
			liveLocalBuildId = null;
			currentEditSecret = null;
			clearLiveConflict();
			snapshotEnvelope = null;
			snapshotCompatibility = null;
			snapshotInputsLoaded = false;
			snapshotUrl = null;
			pendingEditSecret = params.get('edit')?.trim() ?? '';
			if (pendingEditSecret) removeEditSecretFromLocation();
			await openLiveBuildLink(sharedSlug, generation);
			return;
		}

		if (workspaceMode === 'live-view' || workspaceMode === 'snapshot-view') {
			openLocalBuild(localLibrary.activeBuildId, false);
		}
		consumeGearComparisonFragment();
		if (activeLocalBuild.liveShare) void connectActiveLiveShare();
	}

	function setCalculatorState(state: CalculatorState) {
		resetFilters();
		titleAction = null;
		clearWorkbenchApplyNotice();
		calculator = normalizeState(state);
		lastLocalStateJson = serializeState(calculator);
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
		lastLocalAutosaveAttemptJson = serializeState(calculator);
		if (persistLocalLibrary(localLibrary)) {
			lastLocalStateJson = lastLocalAutosaveAttemptJson;
		}
	}

	function clearLiveConflict() {
		liveConflict = false;
		conflictRemoteBuild = null;
	}

	function invalidateLiveConnection() {
		liveConnectionGeneration += 1;
		liveSaveRequested = false;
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
		actionsOpen = false;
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
		if (undoColumn.side === 'a') calculator.statsA = undoColumn.previous;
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
		return (await jazzAuth.getClient()).db;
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
		if (!jazzAuth.configured) return;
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
		replaceState(resolve(`/${url.search}${url.hash}` as '/'), window.history.state ?? {});
	}

	function createLiveEnvelope(state: CalculatorState = calculator) {
		return createSnapshotEnvelope({
			title: workspaceMode === 'live-edit' && liveLocalBuildId
				? localLibrary.builds.find((build) => build.id === liveLocalBuildId)?.name ?? displayedBuildTitle
				: displayedBuildTitle,
			state,
			createdAt: liveEditBaseEnvelope?.createdAt ?? liveBuild?.snapshot.createdAt
		});
	}

	function hasUnsavedLiveChanges() {
		if (!liveEditBaseEnvelope || workspaceMode !== 'live-edit') return false;
		return buildLiveBuildChanges(liveEditBaseEnvelope, createLiveEnvelope()).length > 0;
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
		sharingError = null;
		liveSyncState = 'loading';
		try {
			const db = await getJazzDb();
			const { build } = await fetchLiveBuild(slug, db);
			if (generation !== locationGeneration || slug !== liveSlug) return;
			liveBuild = build;
			liveEditBaseEnvelope = build.snapshot;
			snapshotEnvelope = null;
			snapshotCompatibility = null;
			setCalculatorState(build.snapshot.state);
			liveSyncState = 'synced';
			if (pendingEditSecret) editLinkConfirmOpen = true;
		} catch (error) {
			if (generation !== locationGeneration) return;
			handleLiveError(error, 'Shared build unavailable. The link is invalid or sharing was stopped.');
		}
	}

	async function connectActiveLiveShare() {
		const build = getActiveLocalBuild(localLibrary);
		const share = build.liveShare;
		if (!share) return;
		const generation = ++liveConnectionGeneration;
		const buildId = build.id;
		const slug = share.publicSlug;
		const editSecret = share.editSecret ?? null;
		liveSlug = slug;
		liveLocalBuildId = buildId;
		currentEditSecret = editSecret;
		liveSyncState = navigator.onLine ? 'loading' : 'offline';
		sharingError = null;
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

			workspaceMode = 'live-edit';
			const lastSyncedState = share.lastSyncedState;
			liveEditBaseEnvelope = lastSyncedState
				? createSnapshotEnvelope({
						title: remote.title,
						state: lastSyncedState,
						createdAt: remote.snapshot.createdAt
					})
				: remote.snapshot;

			if (
				(lastSyncedState && serializeState(lastSyncedState) === serializeState(build.state)) ||
				(!lastSyncedState && share.revision < remote.revision)
			) {
				setCalculatorState(remote.snapshot.state);
				recordLiveSync(
					remote,
					remote.snapshot.state,
					remote.snapshot.state,
					buildId,
					editSecret
				);
			}
			liveSyncState = hasUnsavedLiveChanges() ? 'syncing' : 'synced';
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
		replaceCurrentHash(params);
	}

	function stripEditSecret() {
		removeEditSecretFromLocation();
		pendingEditSecret = '';
	}

	function declineEditLink() {
		stripEditSecret();
		editLinkConfirmOpen = false;
	}

	function handleEditLinkDialogChange(open: boolean) {
		editLinkConfirmOpen = open;
		if (!open && pendingEditSecret) stripEditSecret();
	}

	async function acceptEditLink() {
		if (!liveSlug || !pendingEditSecret || !liveBuild) return;
		const generation = locationGeneration;
		const slug = liveSlug;
		const requestedSecret = pendingEditSecret;
		liveSyncState = 'syncing';
		sharingError = null;
		try {
			const db = await getJazzDb();
			const response = await redeemLiveBuildEdit(db, slug, requestedSecret);
			if (generation !== locationGeneration || slug !== liveSlug) return;
			const secret = requestedSecret;
			stripEditSecret();
			editLinkConfirmOpen = false;
			liveBuild = response.build;
			liveEditBaseEnvelope = response.build.snapshot;
			currentEditSecret = secret;

			let nextLibrary = localLibrary;
			let localBuild = nextLibrary.builds.find(
				(build) => build.liveShare?.publicSlug === response.build.publicSlug
			);
			if (!localBuild) {
				nextLibrary = addLocalBuild(nextLibrary, {
					name: response.build.title,
					state: response.build.snapshot.state
				});
				localBuild = getActiveLocalBuild(nextLibrary);
			} else {
				nextLibrary = setActiveLocalBuild(nextLibrary, localBuild.id);
				nextLibrary = updateLocalBuildState(nextLibrary, localBuild.id, response.build.snapshot.state);
			}
			nextLibrary = updateLocalBuildLiveShare(nextLibrary, localBuild.id, {
				publicSlug: response.build.publicSlug,
				editSecret: secret,
				revision: response.build.revision,
				lastSyncedState: response.build.snapshot.state
			});
			persistLocalLibrary(nextLibrary);
			liveLocalBuildId = localBuild.id;
			liveConnectionGeneration += 1;
			workspaceMode = 'live-edit';
			setCalculatorState(response.build.snapshot.state);
			liveSyncState = 'synced';
		} catch (error) {
			if (generation !== locationGeneration || slug !== liveSlug) return;
			stripEditSecret();
			editLinkConfirmOpen = false;
			workspaceMode = 'live-view';
			handleLiveError(error, 'Edit access unavailable. You can keep viewing or fork this build.');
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
				revision: response.build.revision,
				lastSyncedState: response.build.snapshot.state
			}));
			if (
				generation !== liveConnectionGeneration ||
				getActiveLocalBuild(localLibrary).id !== localBuildId
			) return;
			liveBuild = response.build;
			liveEditBaseEnvelope = response.build.snapshot;
			liveSlug = response.build.publicSlug;
			liveLocalBuildId = localBuildId;
			currentEditSecret = response.editSecret;
			workspaceMode = 'live-edit';
			liveSyncState = 'synced';

			if (!window.localStorage.getItem(RECOVERY_ACK_KEY) && jazzAuth.auth.secret) {
				recoveryPhrase = RecoveryPhrase.fromSecret(jazzAuth.auth.secret);
				recoveryDialogOpen = true;
			}
		} catch (error) {
			if (generation !== liveConnectionGeneration) return;
			handleLiveError(error, 'Could not create the live share. This draft is still saved on your device.');
			throw error;
		}
	}

	async function saveLiveBuildNow(): Promise<void> {
		liveSaveRequested = true;
		if (liveLinkRotationInProgress) return;
		if (liveSaveInFlight) return liveSaveInFlight;

		const operation = (async () => {
			while (liveSaveRequested) {
				liveSaveRequested = false;
				const saved = await saveLiveBuildPass();
				if (!saved) break;
				if (workspaceMode === 'live-edit' && hasUnsavedLiveChanges()) {
					liveSaveRequested = true;
				}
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
		if (workspaceMode !== 'live-edit' || !liveBuild || !liveEditBaseEnvelope || !liveSlug) {
			return false;
		}
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const localBuildId = liveLocalBuildId;
		const editSecret = currentEditSecret;
		const baseRevision = liveBuild.revision;
		const nextEnvelope = createLiveEnvelope();
		const changes = buildLiveBuildChanges(liveEditBaseEnvelope, nextEnvelope);
		if (changes.length === 0) {
			liveSyncState = 'synced';
			return false;
		}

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
			liveBuild = build;
			liveEditBaseEnvelope = build.snapshot;
			clearLiveConflict();
			recordLiveSync(
				build,
				build.snapshot.state,
				calculator,
				localBuildId,
				editSecret
			);
			liveSyncState = hasUnsavedLiveChanges() ? 'syncing' : 'synced';
			return true;
		} catch (error) {
			if (generation !== liveConnectionGeneration || liveSlug !== slug) return false;
			if (error instanceof LiveBuildApiError && error.code === 'conflict' && error.build) {
				liveConflict = true;
				conflictRemoteBuild = error.build;
				liveSyncState = 'error';
				sharingError = 'The same field changed elsewhere. Load the shared version or fork your local edits.';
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

	function recordLiveSync(
		build: LiveBuildResource,
		syncedState: CalculatorState,
		localState: CalculatorState = syncedState,
		localBuildId: string | null = liveLocalBuildId,
		editSecret: string | null = currentEditSecret
	) {
		rememberRecoveredLiveBuild(build);
		if (!localBuildId) return;
		const localBuild = localLibrary.builds.find((candidate) => candidate.id === localBuildId);
		if (!localBuild || localBuild.liveShare?.publicSlug !== build.publicSlug) return;
		const stillCurrentSecret =
			liveSlug === build.publicSlug && currentEditSecret
				? currentEditSecret
				: editSecret === localBuild.liveShare.editSecret
					? editSecret
					: localBuild.liveShare.editSecret;
		let nextLibrary = updateLocalBuildState(localLibrary, localBuildId, localState);
		nextLibrary = updateLocalBuildLiveShare(nextLibrary, localBuildId, {
			publicSlug: build.publicSlug,
			...(stillCurrentSecret ? { editSecret: stillCurrentSecret } : {}),
			revision: build.revision,
			lastSyncedState: syncedState
		});
		persistLocalLibrary(nextLibrary);
	}

	async function refreshLiveBuild() {
		if (!liveSlug) return;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const localBuildId = liveLocalBuildId;
		try {
			const db = await getJazzDb();
			const { build } = await fetchLiveBuild(slug, db);
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			if (workspaceMode === 'live-edit' && build.role === 'viewer') {
				detachRevokedLiveShare(
					'Edit access was revoked. Your local draft was kept unchanged.'
				);
				return;
			}
			if (workspaceMode === 'live-edit' && hasUnsavedLiveChanges()) {
				void saveLiveBuildNow();
				return;
			}
			liveBuild = build;
			liveEditBaseEnvelope = build.snapshot;
			setCalculatorState(build.snapshot.state);
			if (workspaceMode === 'live-edit') {
				recordLiveSync(
					build,
					build.snapshot.state,
					build.snapshot.state,
					localBuildId
				);
			}
			liveSyncState = 'synced';
		} catch (error) {
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			if (
				workspaceMode === 'live-edit' &&
				error instanceof LiveBuildApiError &&
				(error.code === 'forbidden' || error.code === 'not_found' || error.code === 'expired')
			) {
				detachRevokedLiveShare(
					'This live share is no longer writable. Your local draft was kept unchanged.'
				);
				return;
			}
			handleLiveError(error, 'Could not refresh the shared build.');
		}
	}

	function handleLiveRevision(revision: number, editGenerationChanged = false) {
		if (!liveBuild || (!editGenerationChanged && revision === liveBuild.revision)) return;
		void refreshLiveBuild();
	}

	function handleLiveUnavailable() {
		if (workspaceMode === 'live-edit') {
			void refreshLiveBuild();
			return;
		}
		liveBuild = null;
		liveEditBaseEnvelope = null;
		setCalculatorState(createDefaultState());
		liveSyncState = 'error';
		sharingError = 'Shared build unavailable. It may have expired or sharing was stopped.';
	}

	function detachRevokedLiveShare(message: string) {
		const localBuildId = liveLocalBuildId;
		invalidateLiveConnection();
		if (localBuildId && localLibrary.builds.some((build) => build.id === localBuildId)) {
			persistLocalLibrary(updateLocalBuildLiveShare(localLibrary, localBuildId, undefined));
		}
		workspaceMode = 'device';
		liveBuild = null;
		liveEditBaseEnvelope = null;
		liveSlug = '';
		liveLocalBuildId = null;
		currentEditSecret = null;
		clearLiveConflict();
		sharingError = null;
		liveSyncState = 'idle';
		replaceCurrentHash();
		showWorkbenchApplyNotice(message);
	}

	function handleLiveError(error: unknown, fallback: string) {
		sharingError = error instanceof Error ? error.message : fallback;
		liveSyncState = navigator.onLine ? 'error' : 'offline';
	}

	async function pinCurrentLiveShare(pinned: boolean) {
		if (!liveSlug) return;
		const generation = liveConnectionGeneration;
		const slug = liveSlug;
		const db = await getJazzDb();
		const { build } = await setLiveBuildPinned(db, slug, pinned);
		if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
		liveBuild = build;
		rememberRecoveredLiveBuild(build);
	}

	async function rotateCurrentEditLink() {
		if (!liveSlug || liveLinkRotationInProgress) return;
		await saveLiveBuildNow();
		if (!liveSlug || workspaceMode !== 'live-edit') return;
		liveLinkRotationInProgress = true;
		const generation = ++liveConnectionGeneration;
		const slug = liveSlug;
		const localBuildId = liveLocalBuildId;
		try {
			const db = await getJazzDb();
			const response = await rotateLiveBuildEditLink(db, slug);
			if (generation !== liveConnectionGeneration || slug !== liveSlug) return;
			// Invalidate any refresh or save that started while the rotation request was in flight.
			liveConnectionGeneration += 1;
			liveBuild = response.build;
			rememberRecoveredLiveBuild(response.build);
			liveEditBaseEnvelope = response.build.snapshot;
			currentEditSecret = response.editSecret;
			if (localBuildId) {
				persistLocalLibrary(updateLocalBuildLiveShare(localLibrary, localBuildId, {
					publicSlug: slug,
					editSecret: response.editSecret,
					revision: response.build.revision,
					lastSyncedState: response.build.snapshot.state
				}));
			}
		} finally {
			liveLinkRotationInProgress = false;
			if (workspaceMode === 'live-edit' && (liveSaveRequested || hasUnsavedLiveChanges())) {
				void saveLiveBuildNow();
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
		liveEditBaseEnvelope = null;
		invalidateLiveConnection();
		liveSlug = '';
		currentEditSecret = null;
		liveLocalBuildId = null;
		workspaceMode = 'device';
		clearLiveConflict();
		liveSyncState = 'idle';
		showWorkbenchApplyNotice('Sharing stopped. Draft kept on this device.');
		replaceCurrentHash();
	}

	function openLocalBuild(buildId: string, clearLocation = true) {
		invalidateLiveConnection();
		const nextLibrary = setActiveLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		const build = getActiveLocalBuild(nextLibrary);
		workspaceMode = 'device';
		liveBuild = null;
		liveEditBaseEnvelope = null;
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
		if (clearLocation) replaceCurrentHash();
		if (build.liveShare) void connectActiveLiveShare();
	}

	function createDeviceBuild(name: string) {
		const nextLibrary = addLocalBuild(localLibrary, { name });
		persistLocalLibrary(nextLibrary);
		openLocalBuild(nextLibrary.activeBuildId);
	}

	function renameDeviceBuild(buildId: string, name: string) {
		persistLocalLibrary(renameLocalBuild(localLibrary, buildId, name));
	}

	function duplicateDeviceBuild(buildId: string) {
		const nextLibrary = duplicateLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		openLocalBuild(nextLibrary.activeBuildId);
	}

	function deleteDeviceBuild(buildId: string) {
		const wasCurrent = buildId === localLibrary.activeBuildId;
		const nextLibrary = deleteLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		if (wasCurrent) openLocalBuild(nextLibrary.activeBuildId);
	}

	function resetDeviceBuild(buildId: string) {
		const nextLibrary = resetLocalBuild(localLibrary, buildId);
		persistLocalLibrary(nextLibrary);
		if (buildId === nextLibrary.activeBuildId) setCalculatorState(getActiveLocalBuild(nextLibrary).state);
	}

	function forkCurrentToDrafts() {
		const nextLibrary = addLocalBuild(localLibrary, {
			name: `${displayedBuildTitle} copy`,
			state: calculator
		});
		persistLocalLibrary(nextLibrary);
		openLocalBuild(nextLibrary.activeBuildId);
		openBuilds('drafts');
		showWorkbenchApplyNotice('Saved a copy on this device.');
	}

	function openMyDrafts() {
		openLocalBuild(localLibrary.activeBuildId);
		openBuilds('drafts');
	}

	function loadSharedConflictVersion() {
		if (!conflictRemoteBuild) return;
		liveBuild = conflictRemoteBuild;
		liveEditBaseEnvelope = conflictRemoteBuild.snapshot;
		setCalculatorState(conflictRemoteBuild.snapshot.state);
		recordLiveSync(conflictRemoteBuild, conflictRemoteBuild.snapshot.state);
		clearLiveConflict();
		sharingError = null;
		liveSyncState = 'synced';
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
		liveEditBaseEnvelope = recoveredBuild.snapshot;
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
		replaceCurrentHash();
		buildsSharingOpen = true;
		buildsSharingTab = 'share';
		showWorkbenchApplyNotice('Attached the recovered share to this device.');
	}

	function revealRecoveryPhrase() {
		if (!jazzAuth.auth.secret) {
			throw new Error('The live-share identity is still loading. Try again in a moment.');
		}
		recoveryPhrase = RecoveryPhrase.fromSecret(jazzAuth.auth.secret);
		recoveryDialogOpen = true;
	}

	function acknowledgeRecoveryPhrase() {
		window.localStorage.setItem(RECOVERY_ACK_KEY, 'acknowledged');
		recoveryPhrase = null;
		recoveryDialogOpen = false;
	}

	async function restoreLiveShareIdentity(phrase: string) {
		const recoveredSecret = RecoveryPhrase.toSecret(phrase);
		window.sessionStorage.setItem(RECOVERY_CONTINUATION_KEY, 'pending');
		recoveredLiveBuilds = [];
		recoveredLiveSharesError = null;
		recoveredLiveSharesStatus = 'loading';
		try {
			await jazzAuth.auth.login(recoveredSecret);
		} catch (error) {
			window.sessionStorage.removeItem(RECOVERY_CONTINUATION_KEY);
			recoveredLiveSharesStatus = 'error';
			throw error;
		}
		window.location.reload();
	}

	function handleJazzRuntimeError(error: unknown) {
		if (liveSlug) {
			handleLiveError(error, 'The live connection could not start.');
		}
	}

	async function retrySharing() {
		if (liveConflict) return;
		if (workspaceMode === 'live-edit' && liveBuild) {
			await saveLiveBuildNow();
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
		if (workspaceMode === 'live-edit' || workspaceMode === 'live-view') void retrySharing();
	}

	function handleOffline() {
		if (workspaceMode === 'live-edit') liveSyncState = 'offline';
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

	function requestBackupImport() {
		backupInput?.click();
	}

	async function importBackupFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const text = await file.text();
		try {
			const merged = mergeLocalBuildBackup(localLibrary, text);
			persistLocalLibrary(merged.library);
			showWorkbenchApplyNotice(`${merged.importedCount} ${merged.importedCount === 1 ? 'draft' : 'drafts'} imported.`);
			return;
		} catch {
			try {
				const state = parseLegacyCalculatorStateBackup(text);
				const nextLibrary = addLocalBuild(localLibrary, {
					name: file.name.replace(/\.json$/iu, ''),
					state
				});
				persistLocalLibrary(nextLibrary);
				openLocalBuild(nextLibrary.activeBuildId);
				showWorkbenchApplyNotice('Build backup imported.');
				return;
			} catch {
				storageError = 'This file is not a valid build or build-library backup.';
			}
		}
	}

	function applyScreenshotImportResult(nextStats: UiStats, notice: string) {
		resetFilters();
		calculator.stats = nextStats;
		clearDraftsForPanel('base');
		showWorkbenchApplyNotice(notice);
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
		const cleanUrl = new URL(window.location.href);
		cleanUrl.hash = fragmentParams.toString();
		replaceState(
			resolve(`/${cleanUrl.search}${cleanUrl.hash}` as '/'),
			window.history.state ?? {}
		);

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
		calculator = mergeGearComparisonCandidate(calculator, candidate, target);
		clearDraftsForPanel(target);
		const skipped = candidate.omitted.length;
		const skippedText = skipped === 0
			? ''
			: ` ${skipped} unsupported ${skipped === 1 ? 'stat was' : 'stats were'} skipped.`;
		showWorkbenchApplyNotice(
			`${candidate.item.pieceType} imported into Change ${target.toUpperCase()}.${skippedText}`
		);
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
		if (workspaceMode === 'live-edit') void saveLiveBuildNow();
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

	function formatNumber(value: number) {
		const sign = value > 0 ? '+' : '';
		return `${sign}${numberFormatter.format(value)}`;
	}

	function formatBuffPair(flat: number, percent: number) {
		const parts = [];
		if (flat !== 0) parts.push(formatNumber(flat));
		if (percent !== 0) parts.push(`${formatNumber(percent)}%`);
		return parts.join(' / ');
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

<svelte:window onkeydown={openSearchShortcut} ononline={handleOnline} onoffline={handleOffline} />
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
	{#if jazzAuth.client}
		<JazzSvelteProvider client={jazzAuth.client}>
			{#if liveSlug && jazzAuth.configured}
				{#key liveSlug}
					<LiveBuildSubscription
						slug={liveSlug}
						onRevision={handleLiveRevision}
						onUnavailable={handleLiveUnavailable}
						onError={(error) => handleLiveError(error, 'The live connection was interrupted.')}
					/>
					{#if collaborationMode}
						<LiveBuildPresence
							slug={liveSlug}
							mode={collaborationMode}
							role={collaborationRole}
							target={workspaceMode === 'live-edit' ? collaborationTarget : null}
							onParticipants={handleCollaborationParticipants}
						/>
					{/if}
				{/key}
			{/if}
		</JazzSvelteProvider>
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
	<div class="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl">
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

{#if sharingError && readOnlyWorkspace && !snapshotNeedsFrozenResults}
	<div class="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl">
		<Alert.Root variant={sharedWorkspaceReady ? 'default' : 'destructive'} class="shadow-lg">
			<AlertTriangleIcon />
			<Alert.Title>{sharedWorkspaceReady ? 'Shared build notice' : 'Shared build unavailable'}</Alert.Title>
			<Alert.Description>{sharingError}</Alert.Description>
			<div class="col-span-full mt-3 flex flex-wrap gap-2">
				{#if liveSlug && !liveBuild}
					<Button size="sm" variant="outline" onclick={retrySharing}>Retry</Button>
				{/if}
				<Button size="sm" onclick={openMyDrafts}>Open my drafts</Button>
			</div>
		</Alert.Root>
	</div>
{/if}

{#if snapshotNeedsFrozenResults && snapshotFrozenSummary && snapshotEnvelope}
	<section
		class={`relative z-40 mx-auto w-full max-w-4xl px-4 ${snapshotFrozenOnly ? 'flex min-h-dvh items-center py-12' : 'pt-6'}`}
		aria-labelledby="frozen-snapshot-title"
	>
		<Card.Root class="w-full shadow-xl">
			<Card.Header>
				<div>
					<p class="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
						Author's frozen snapshot
					</p>
					<Card.Title id="frozen-snapshot-title" class="mt-1 text-xl">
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
						<p class="mt-1 text-lg font-semibold tabular-nums">{result[1]}</p>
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
						View inputs recalculated today
					</Button>
				{/if}
				<Button onclick={openMyDrafts}>Open my drafts</Button>
			</Card.Footer>
		</Card.Root>
	</section>
{/if}

{#if workspaceMode !== 'device' && sharedWorkspaceReady}
	<div class="shared-tools fixed inset-x-3 bottom-3 z-50 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-2 rounded-xl border bg-popover/95 p-2.5 text-popover-foreground shadow-xl backdrop-blur">
		<Badge variant={workspaceMode === 'live-edit' ? 'secondary' : 'outline'}>
			{sharingStatus.label}
		</Badge>
		<span class="max-w-64 truncate text-sm font-medium">{displayedBuildTitle}</span>
		{#if collaborationMode}
			<Popover.Root bind:open={collaborationPopoverOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" variant="outline" aria-label="Show people in this live build">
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
							Editors show the field they are using. Select an active field to reveal it once.
						</Popover.Description>
					</Popover.Header>
					{#if visibleCollaborationParticipants.length > 0}
						<div role="list" class="flex max-h-72 flex-col gap-1 overflow-y-auto">
							{#each visibleCollaborationParticipants as participant (participant.id)}
								{@const canReveal = participant.target && !(workspaceMode === 'live-view' && participant.target === 'buffs')}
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
		{#if canForkSharedWorkspace}
			<Button size="sm" onclick={forkCurrentToDrafts}>
				<GitForkIcon data-icon="inline-start" />
				Save a copy
			</Button>
		{/if}
		<Button size="sm" variant="outline" onclick={openMyDrafts}>Open my drafts</Button>
		{#if workspaceMode === 'live-edit'}
			<Button size="sm" variant="ghost" onclick={() => openBuilds('share')}>Share controls</Button>
		{/if}
	</div>
{/if}

{#if liveConflict}
	<div class="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl">
		<Alert.Root variant="destructive" class="shadow-lg">
			<AlertTriangleIcon />
			<Alert.Title>These edits conflict with another editor</Alert.Title>
			<Alert.Description>{sharingError}</Alert.Description>
			<div class="col-span-full mt-3 flex flex-wrap gap-2">
				<Button size="sm" variant="outline" onclick={loadSharedConflictVersion}>Load shared version</Button>
				<Button size="sm" onclick={forkCurrentToDrafts}>Save my edits as a copy</Button>
			</div>
		</Alert.Root>
	</div>
{/if}

{#if !snapshotFrozenOnly}
<main id="calculator-workspace" class:shared={workspaceMode !== 'device'} class:read-only={readOnlyWorkspace} inert={readOnlyWorkspace && !sharedWorkspaceReady}>
	<Tooltip.Provider delayDuration={250}>
		<nav class="tool-rail" aria-label="Calculator tools" inert={readOnlyWorkspace}>
			<button aria-label="Back to top" class="mascot" onclick={() => scrollToSection('calculator-workspace')}>
				<img src={mascot} alt="" width="48" height="48" />
			</button>
			<button aria-current="page" onclick={() => scrollToSection('calculator-workspace')}>
				<CalculatorIcon /><span>Calc<span class="small-screen">ulate</span></span>
			</button>
			<button aria-label="My builds" onclick={() => openBuilds('drafts')}><FoldersIcon />Builds</button>
			<button aria-label="Stat equivalence" onclick={() => equivalenceOpen = true}><ScaleIcon />Values</button>
			<button aria-label="Import screenshot" disabled={readOnlyWorkspace} onclick={() => screenshotImportOpen = true}><ImagePlusIcon />Import</button>
			<div class="rail-foot">
				<ThemeToggle />
				<Button size="icon" variant="ghost" aria-label="Calculator preferences" title="Preferences" onclick={() => preferencesOpen = true}>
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
				<span class="save-status" role="status">
					{#if sharingStatus.kind === 'saved' || sharingStatus.kind === 'synced'}<CircleCheckIcon />
					{:else if sharingStatus.kind === 'error'}<AlertTriangleIcon />
					{:else if sharingStatus.kind === 'read-only'}<EyeIcon />{/if}
					{sharingStatus.label}
				</span>
				{#if !readOnlyWorkspace}
					<Button class="share-build" aria-label="Share build" onclick={() => openBuilds('share')}>
						<Share2Icon /><span>Share</span>
					</Button>
				{/if}
				<button class="small-screen mobile-menu" aria-label="Calculator preferences" onclick={() => preferencesOpen = true}><MenuIcon /></button>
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
						<Popover.Root bind:open={titleOpen}>
							<Popover.Trigger id="build-actions" aria-label={`Build options, ${displayedBuildTitle}`} class="build-title">
								<span title={displayedBuildTitle}>{displayedBuildTitle}</span><ChevronDownIcon />
							</Popover.Trigger>
							<Popover.Content align="start" class="w-60 gap-1 p-1.5">
								{#if workspaceMode === 'device'}
									<Button id="rename-build" variant="ghost" class="justify-start" onclick={() => startTitleEdit('rename')}>
										<PencilIcon /> Rename build
									</Button>
								{/if}
								<Button variant="ghost" class="justify-start" onclick={() => { titleOpen = false; openBuilds('drafts'); }}>
									<FoldersIcon /> My builds
								</Button>
								{#if workspaceMode === 'device'}
									<Button variant="ghost" class="justify-start" onclick={() => startTitleEdit('new')}>
										<PlusIcon /> New build
									</Button>
									<Separator />
									<Button variant="ghost" class="justify-start" onclick={loadExample}><UmbrellaIcon /> Open example build</Button>
								{/if}
							</Popover.Content>
						</Popover.Root>
					</h1>
					<Button variant="outline" class="copy-build" aria-label="Duplicate build" onclick={copyCurrent}>
						<CopyIcon /><span class="desktop-copy">Duplicate build</span><span class="small-screen">Copy</span>
					</Button>
				{/if}
			</div>
			<div class="build-controls" class:long-preset={(selectedClassPreset?.length ?? 0) > 11}>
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
					<label for="target">
						<TargetIcon />
						<span class="truncate">{TARGETS[calculator.settings.target].label.replace(/^\[.*?\] /, '')}</span>
						<ChevronDownIcon />
					</label>
					<select id="target" disabled={readOnlyWorkspace} aria-label="Target" bind:value={calculator.settings.target}>
						{#each Object.entries(TARGETS) as [key, target] (key)}
							<option value={key}>{target.label}</option>
						{/each}
					</select>
				</div>
				<button class="buffs-button" class:excluded={!buffed} aria-label={`Buffs, ${activeBuffCount} active`} onclick={openBuffsSheet}>
					<FlaskConicalIcon /><span>Buffs</span><b>{activeBuffCount}</b>
				</button>
				<button aria-label="Combat settings" class="combat-button" onclick={() => combatOpen = true}>
					<SlidersHorizontalIcon /><span>Combat</span>
				</button>
			</div>

			<div class="workspace">
				<section id="stats" class="stats-panel" data-collaboration-target="workbench" aria-label="Character stats" class:compact>
					<div class="table-actions">
						{#if searchOpen}
							{@const count = groups.reduce((sum, group) => sum + group.keys.length, 0)}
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
							<Popover.Root bind:open={actionsOpen}>
								<Popover.Trigger>
									{#snippet child({ props })}
										<Button {...props} variant="ghost" size="icon" disabled={readOnlyWorkspace} aria-label="More stat actions" title="More stat actions">
											<EllipsisIcon />
										</Button>
									{/snippet}
								</Popover.Trigger>
								<Popover.Content align="end" class="w-56 gap-1 p-1.5">
									{#each ['a', 'b'] as const as id (id)}
										{@const other = id === 'a' ? 'b' : 'a'}
										<Button variant="ghost" class="justify-start" disabled={id === 'a' ? !hasAChanges : !hasBChanges}
											onclick={() => replaceColumn(other, id)}>
											<CopyIcon data-icon="inline-start" /> Copy {id.toUpperCase()} to {other.toUpperCase()}
										</Button>
									{/each}
									<Separator />
									<Button variant="ghost" class="justify-start" disabled={!hasAChanges} onclick={() => replaceColumn('a')}>
										<EraserIcon data-icon="inline-start" /> Clear A
									</Button>
									<Button variant="ghost" class="justify-start" disabled={!hasBChanges} onclick={() => replaceColumn('b')}>
										<EraserIcon data-icon="inline-start" /> Clear B
									</Button>
									<Separator />
									<Button variant="ghost" class="justify-start" onclick={() => { actionsOpen = false; tipsOpen = true; }}>
										<KeyboardIcon /> Input tips
									</Button>
									<Button variant="destructive" class="justify-start" onclick={() => { actionsOpen = false; resetOpen = true; }}>
										<RotateCcwIcon data-icon="inline-start" /> Reset build
									</Button>
								</Popover.Content>
							</Popover.Root>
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

<Sheet.Root bind:open={preferencesOpen}>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-[min(100vw,25rem)]">
		<Sheet.Header class="border-b p-5">
			<Sheet.Title>Preferences</Sheet.Title>
			<Sheet.Description>{sharingStatus.label}</Sheet.Description>
		</Sheet.Header>
		<div class="space-y-5 px-5 pt-4 pb-6">
			<div class="flex items-center justify-between font-semibold">Appearance <ThemeToggle /></div>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<span class="font-semibold">Row height</span>
				<div class="inline-flex gap-1 rounded-xl bg-muted p-1">
					{#each ['Regular', 'Compact'] as size, i (size)}
						<Button size="sm" variant={compact === Boolean(i) ? 'default' : 'ghost'} aria-pressed={compact === Boolean(i)} onclick={() => setDensity(Boolean(i))}>{size}</Button>
					{/each}
				</div>
			</div>
			<Separator />
			<div class="flex flex-col gap-1">
				{#if workspaceMode === 'live-edit'}
					<Button variant="ghost" class="justify-start" onclick={() => { preferencesOpen = false; screenshotImportOpen = true; }}><ImagePlusIcon /> Import screenshot</Button>
					<Button variant="ghost" class="justify-start" onclick={() => { preferencesOpen = false; equivalenceOpen = true; }}><ScaleIcon /> Stat equivalence</Button>
				{/if}
				<Button variant="ghost" class="justify-start" onclick={() => { preferencesOpen = false; tipsOpen = true; }}><KeyboardIcon /> Input tips</Button>
				<Button variant="ghost" disabled={readOnlyWorkspace} class="justify-start" onclick={() => { preferencesOpen = false; openBuilds('backup'); }}><FoldersIcon /> Backup and recovery</Button>
				<Button variant="ghost" class="justify-start" onclick={() => { preferencesOpen = false; auditOpen = true; }}><ListChecksIcon /> Buffed stats and defenses</Button>
				<Button variant="ghost" class="justify-start" onclick={() => { preferencesOpen = false; resultOpen = true; }}><GaugeIcon /> Damage breakdown</Button>
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

<Sheet.Root bind:open={tipsOpen}>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-[min(100vw,26rem)]">
		<Sheet.Header class="border-b p-5">
			<Sheet.Title>Input tips</Sheet.Title>
			<Sheet.Description>Compare two upgrades against your current build.</Sheet.Description>
		</Sheet.Header>
		<div class="space-y-5 px-5 pt-4 pb-6 text-base">
			<p>Enter your current stats in <strong>Base</strong> or import a screenshot. On mobile, tap the numbers under a stat name to edit them.</p>
			<p>Enter only what each upgrade adds or removes in <strong>Change A</strong> and <strong>Change B</strong>. Use a minus sign for losses.</p>
			<p>For a bonus of 300 plus 5%, enter <strong>300</strong> in the first field and <strong>5</strong> in the % field.</p>
			<p>Search accepts abbreviations like <strong>ATK</strong> and <strong>CDMG</strong>. Press Enter to edit the first match and Escape to return to search.</p>
			<Separator />
			<h3 class="font-display text-xl font-bold">Keyboard shortcuts</h3>
			{#each shortcuts as shortcut (shortcut[0])}
				<div class="flex items-center justify-between text-sm">
					{shortcut[0]} <kbd class="rounded-md border bg-muted px-2 py-1 text-xs">{shortcut[1]}</kbd>
				</div>
			{/each}
		</div>
	</Sheet.Content>
</Sheet.Root>

<Sheet.Root bind:open={combatOpen}>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-[min(100vw,30rem)]">
		<Sheet.Header class="border-b p-5">
			<div class="flex items-center gap-3">
				{#if selectedClassPreset}<ClassPortrait art={selectedClassArt} />{/if}
				<div class="flex min-w-0 flex-col gap-1">
					<Sheet.Title>Combat settings</Sheet.Title>
					<Sheet.Description>
						{selectedClassPreset ? selectedClassPreset + ' · ' : ''}{TARGETS[calculator.settings.target].label.replace(/^\[.*?\] /, '')}
					</Sheet.Description>
				</div>
			</div>
		</Sheet.Header>
		<div id="parameters" data-collaboration-target="parameters" class="px-5 pt-4 pb-6" inert={readOnlyWorkspace}>
			<div class="mb-5 flex items-center gap-2">
				<h3 class="font-display text-xl font-semibold">Damage factors</h3>
				{@render collaborationPanelMarker('parameters')}
				<Popover.Root bind:open={presetsOpen}>
					<Popover.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="secondary" size="sm" class="ml-auto">
								{activeFactorPreset?.label ?? 'Presets'} <ChevronDownIcon data-icon="inline-end" />
							</Button>
						{/snippet}
					</Popover.Trigger>
					<Popover.Content align="end" class="w-64 max-w-[calc(100vw-2rem)] gap-1 p-1.5">
						{#if selectedClassPreset}
							{@const name = selectedClassPreset}
							<Button variant="ghost" class="justify-start" disabled={!classPresetCustomized}
								onclick={() => {
									calculator.settings = applyClassPreset(calculator.settings, name);
									presetsOpen = false;
								}}>
								<RotateCcwIcon /> Restore {selectedClassArt.label} preset
							</Button>
							<Separator />
						{/if}
						{#each QUICK_FACTOR_PRESETS as preset (preset.label)}
							<Button variant="ghost" class="justify-between" aria-pressed={activeFactorPreset === preset}
								onclick={() => {
									calculator.settings = applyQuickPreset(calculator.settings, preset);
									presetsOpen = false;
								}}>
								{preset.label}
								{#if activeFactorPreset === preset}<CheckIcon />{/if}
							</Button>
						{/each}
					</Popover.Content>
				</Popover.Root>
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
				This restores the default stats, buffs and combat settings for “{displayedBuildTitle}” and clears both changes.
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

<Sheet.Root bind:open={equivalenceOpen}>
	<Sheet.Content side="right" class="data-[side=right]:w-[min(100vw,44rem)] data-[side=right]:sm:max-w-none overflow-y-auto p-0">
		<Sheet.Header class="border-b border-border/80 px-5 py-4">
			<Sheet.Title>Stat equivalence</Sheet.Title>
			<Sheet.Description>Compare stat gains against your base build {buffed ? 'with buffs' : 'without buffs'}.</Sheet.Description>
		</Sheet.Header>
		<div class="p-5">
			{@render equivalencePanel('sheet')}
		</div>
	</Sheet.Content>
</Sheet.Root>

<Sheet.Root bind:open={auditOpen}>
	<Sheet.Content side="right" class="data-[side=right]:w-[min(100vw,34rem)] data-[side=right]:sm:max-w-none overflow-y-auto p-0">
		<Sheet.Header class="border-b border-border/80 px-5 py-4">
			<Sheet.Title>Buffed stats and defenses</Sheet.Title>
			<Sheet.Description>{activeBuffCount} active buffs · {TARGETS[calculator.settings.target].label}</Sheet.Description>
		</Sheet.Header>

		<div class="space-y-4 p-5">
			<section class="rounded-lg border border-border bg-card p-4">
				<h2 class="mb-2 text-sm font-semibold">Buff bonuses</h2>
				{#each buffDeltaRows as row (row.key)}
					<div class="flex justify-between gap-2 border-b py-2 text-sm last:border-b-0">
						<span>{statLabels[row.key]}</span>
						<span class="text-right text-positive tabular-nums">{formatBuffPair(row.flat, row.percent)}</span>
					</div>
				{:else}
					<p class="text-sm text-muted-foreground">No buffs selected.</p>
				{/each}
			</section>
			<section class="rounded-lg border border-border bg-card">
				<div class="flex items-center gap-2 border-b border-border/80 px-4 py-3">
					<BadgePercentIcon class="size-4 text-primary" />
					<h2 class="text-sm font-semibold">Buffed stats</h2>
				</div>
				<div class="max-h-[24rem] overflow-y-auto p-4">
					<div class="space-y-2">
						{#each STAT_KEYS as key (key)}
							<div class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-border/60 pb-2 text-xs last:border-b-0 last:pb-0">
								<span class="truncate text-muted-foreground">{statLabels[key]}</span>
								<span class="font-medium tabular-nums">{buffedUiStats[key][0]}</span>
								<span class="text-muted-foreground tabular-nums">{buffedUiStats[key][1]}</span>
							</div>
						{/each}
					</div>
				</div>
			</section>

			<section class="rounded-lg border border-border bg-card">
				<div class="flex items-center gap-2 border-b border-border/80 px-4 py-3">
					<TargetIcon class="size-4 text-primary" />
					<h2 class="text-sm font-semibold">Target defenses</h2>
				</div>
				<div class="grid gap-3 p-4">
					{#each ENEMY_TYPES as enemy (enemy)}
						<div class="space-y-2 border-b border-border/70 pb-3 last:border-b-0 last:pb-0">
							<div class="text-xs font-semibold uppercase text-muted-foreground">{enemy}</div>
							<div class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
								<span class="text-muted-foreground">Scaling</span>
								<span class="text-right tabular-nums">{report.defenses[enemy].multiplier}</span>
								<span class="text-muted-foreground">Flat</span>
								<span class="text-right tabular-nums">{report.defenses[enemy].flat.toLocaleString()}</span>
								<span class="text-muted-foreground">Mitigation</span>
								<span class="text-right tabular-nums">{formatPercent(report.defenses[enemy].mitigation)}</span>
								<span class="text-muted-foreground">Phasing</span>
								<span class="text-right tabular-nums">{formatPercent(report.defenses[enemy].phasing)}</span>
							</div>
						</div>
					{/each}
				</div>
			</section>
		</div>
	</Sheet.Content>
</Sheet.Root>

<ScreenshotImportSheet
	bind:open={screenshotImportOpen}
	baseStats={calculator.stats}
	onApply={applyScreenshotImportResult}
/>

<Sheet.Root bind:open={gearImportOpen}>
	<Sheet.Content side="right" class="data-[side=right]:w-[min(100vw,30rem)] data-[side=right]:sm:max-w-none overflow-y-auto p-0">
		<Sheet.Header class="border-b border-border/80 px-5 py-4">
			<Sheet.Title>Import gear comparison</Sheet.Title>
			<Sheet.Description>
				Both comparison columns already contain values. Choose which one to replace.
			</Sheet.Description>
		</Sheet.Header>

		{#if pendingGearImport}
			<div class="flex flex-col gap-5 p-5">
				<div class="flex flex-col gap-2">
					<div class="flex flex-wrap items-center gap-2">
						<Badge variant="secondary">{pendingGearImport.item.pieceType}</Badge>
						{#if pendingGearImport.item.enchantLevel !== undefined}
							<Badge variant="outline">Lv. {pendingGearImport.item.enchantLevel}</Badge>
						{/if}
					</div>
					<p class="text-sm font-medium">{pendingGearImport.label}</p>
					<p class="text-sm text-muted-foreground">
						Your base stats, buffs, class preset, settings, and the other comparison column will stay unchanged.
					</p>
				</div>

				{#if pendingGearImport.omitted.length > 0}
					<div class="flex flex-col gap-2 rounded-md border border-border/80 bg-muted/30 p-3">
						<p class="text-sm font-medium">Not modeled by this calculator</p>
						<p class="text-sm text-muted-foreground">
							{pendingGearImport.omitted.map((line) => line.stat).join(', ')}
						</p>
					</div>
				{/if}

				<div class="flex flex-wrap gap-2">
					<Button onclick={() => replaceChangeWithPendingGearImport('a')}>
						Replace Change A
					</Button>
					<Button variant="secondary" onclick={() => replaceChangeWithPendingGearImport('b')}>
						Replace Change B
					</Button>
					<Button variant="outline" onclick={cancelPendingGearImports}>
						Cancel
					</Button>
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<BuildsSharingSheet
	bind:open={buildsSharingOpen}
	bind:recoveryDialogOpen
	bind:activeTab={buildsSharingTab}
	builds={buildSummaries}
	activeBuildId={localLibrary.activeBuildId}
	mode={workspaceMode}
	liveShare={liveShareSummary}
	{snapshotUrl}
	{recoveryPhrase}
	recoveredLiveShares={recoveredLiveShareSummaries}
	{recoveredLiveSharesStatus}
	{recoveredLiveSharesError}
	status={sharingStatus}
	error={sharingError ?? storageError}
	onSelectBuild={openLocalBuild}
	onCreateBuild={createDeviceBuild}
	onRenameBuild={renameDeviceBuild}
	onDuplicateBuild={duplicateDeviceBuild}
	onDeleteBuild={deleteDeviceBuild}
	onResetBuild={resetDeviceBuild}
	onCreateSnapshot={createSnapshotLink}
	onCreateLiveShare={readOnlyWorkspace ? undefined : createCurrentLiveShare}
	onPinLiveShare={pinCurrentLiveShare}
	onRotateEditLink={rotateCurrentEditLink}
	onStopLiveShare={stopCurrentLiveShare}
	onExportCurrent={exportCurrentBuild}
	onExportLibrary={exportBuildLibrary}
	onImportBackup={requestBackupImport}
	onRefreshRecoveredLiveShares={jazzAuth.configured ? refreshRecoveredLiveShares : undefined}
	onAttachRecoveredLiveShare={jazzAuth.configured ? attachRecoveredLiveShareToDevice : undefined}
	onRevealRecoveryPhrase={revealRecoveryPhrase}
	onRestoreIdentity={restoreLiveShareIdentity}
	onAcknowledgeRecoveryPhrase={acknowledgeRecoveryPhrase}
	onForkToDrafts={forkCurrentToDrafts}
	onOpenDrafts={openMyDrafts}
	onRetry={retryPersistence}
/>

<AlertDialog.Root bind:open={editLinkConfirmOpen} onOpenChange={handleEditLinkDialogChange}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Edit shared build?</AlertDialog.Title>
			<AlertDialog.Description>
				Changes will sync to everyone using this live build. You can save a separate copy on this device at any time.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel onclick={declineEditLink}>View only</AlertDialog.Cancel>
			<Button disabled={liveSyncState === 'syncing'} onclick={acceptEditLink}>
				{liveSyncState === 'syncing' ? 'Opening…' : 'Open for editing'}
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
	{@const collaborators = remoteCollaboratorsForSurface(target)}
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
	{@const collaborators = remoteCollaboratorsForTarget(target)}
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
	{@const collaborators = remoteCollaboratorsForPanel(panelId)}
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
	{@const inputId = statInputId(panelId, key, index)}
	{@const collaborationFieldTarget = statCollaborationTarget(panelId, key, index)}
	{@const state = inputState(panelId, stats[key][index], inputId, index)}
	{@const cellImpact = cellImpactFor(panelId, key, index)}
	{@const label = `${panelLabel(panelId)} ${statLabels[key]} ${index === 0 ? 'flat' : 'percent'}`}
	{@const valueHint = state.displayValue ? ` · ${state.displayValue}${index === 1 ? '%' : ''}` : ''}
	{@const positiveDraft = state.focused && panelId !== 'base' && Number(cleanNumericText(state.draftValue)) > 0 && !state.draftValue.includes('+')}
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
	{@const hasA = calculator.statsA[row.key].some(isNonZeroValue)}
	{@const hasB = calculator.statsB[row.key].some(isNonZeroValue)}
	{@const side = hasA && hasB ? row.winner : hasA ? 'a' : 'b'}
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

{#snippet equivalencePanel(prefix: string)}
	<Tabs.Tabs bind:value={equivalenceTab}>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<Tabs.List>
				<Tabs.Trigger value="damage">Damage %</Tabs.Trigger>
				<Tabs.Trigger value="critical">Critical</Tabs.Trigger>
			</Tabs.List>
			{#if equivalenceTab === 'critical'}
				<Badge variant="secondary">
					{equivalence.criticalIncrease.toFixed(5)}% damage
				</Badge>
			{/if}
		</div>
		<Tabs.Content value="damage" class="mt-3 flex flex-col gap-4">
			<div class="equivalence-input">
				<Label for={`${prefix}-eq-percent`}>Damage increase</Label>
				<div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
					<Input id={`${prefix}-eq-percent`} step="any" type="number" bind:value={equivalenceValues.perc} class="text-right tabular-nums" />
					<span class="text-sm text-muted-foreground">%</span>
				</div>
			</div>
			{@render equivalenceTable(equivalence.percent, 'Flat needed', '% needed')}
		</Tabs.Content>
		<Tabs.Content value="critical" class="mt-3 flex flex-col gap-4">
			<div class="equivalence-input">
				<Label for={`${prefix}-eq-critical`}>Critical damage</Label>
				<Input id={`${prefix}-eq-critical`} step="any" type="number" bind:value={equivalenceValues.critical} class="text-right tabular-nums" />
			</div>
			{@render equivalenceTable(equivalence.critical, 'Flat needed', '% needed')}
		</Tabs.Content>
	</Tabs.Tabs>
{/snippet}

{#snippet equivalenceTable(
	values: Record<StatKey, [string, string]>,
	valueHeading: string,
	percentHeading: string
)}
	<div class="equivalence-table overflow-hidden rounded-xl border">
		<Table.Table>
			<Table.TableHeader>
				<Table.TableRow>
					<Table.TableHead>Stat</Table.TableHead>
					<Table.TableHead class="text-right">{valueHeading}</Table.TableHead>
					<Table.TableHead class="text-right">{percentHeading}</Table.TableHead>
				</Table.TableRow>
			</Table.TableHeader>
			<Table.TableBody>
				{#each STAT_KEYS as key (key)}
					<Table.TableRow>
						<Table.TableCell>{statLabels[key]}</Table.TableCell>
						<Table.TableCell class="text-right tabular-nums">{equivalentValue(values[key][0])}</Table.TableCell>
						<Table.TableCell class="text-right tabular-nums">{equivalentValue(values[key][1])}</Table.TableCell>
					</Table.TableRow>
				{/each}
			</Table.TableBody>
		</Table.Table>
	</div>
{/snippet}
