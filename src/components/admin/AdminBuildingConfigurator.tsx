import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  Flame,
  Layers,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EgressFloorCanvas, type HazardMarker } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import { useAuth } from "@/lib/auth-context";
import {
  addAssemblyPointToBlueprint,
  addRoomToBlueprintFloor,
  canAdministerTenantInstitution,
  canReadTenantCampus,
  createTemplateUniversityBlueprint,
  deleteCampusBuildingForTenant,
  listCampusesForTenant,
  loadCampusBuildingsForTenant,
  removeRoomFromBlueprintFloor,
  saveUniversityBlueprintToDb,
  updateDoorInBlueprintFloor,
  updateRoomInBlueprintFloor,
  upsertDoorInBlueprintFloor,
  type BuildingHazardPlacement,
  type BuildingRepoClient,
  type StoredUniversityBuilding,
  type TenantAuthContext,
} from "@/lib/egress/building-repository";
import {
  compileBlueprint,
  type AssemblyPointSpec,
  type FloorBlueprintSpec,
  type RectRoomSpec,
  type SemanticCapability,
  type UniversityBlueprint,
} from "@/lib/egress/university-blueprints";
import type { Campus, RoomType } from "@/lib/supabase";

const ROOM_TYPES: readonly RoomType[] = [
  "classroom",
  "laboratory",
  "library",
  "auditorium",
  "office",
  "cafeteria",
  "utility",
  "restroom",
  "other",
];

const HAZARD_KINDS: readonly HazardMarker["kind"][] = [
  "fire",
  "seismic",
  "flood",
  "cyclone",
  "chemical",
  "electrical",
];

const ASSEMBLY_ROLES: readonly AssemblyPointSpec["role"][] = [
  "muster",
  "triage",
  "responder_staging",
  "refuge",
];

const ALL_CAPABILITIES: readonly SemanticCapability[] = [
  "classroom",
  "chemistry_lab",
  "robotics_lab",
  "computer_lab",
  "eyewash",
  "library_atrium",
  "cyclone_shelter",
  "windowless_core",
  "exit_lobby",
  "basement_electrical",
  "drainage",
  "elevated_refuge",
  "dispatch_desk",
  "health_centre",
  "stair_shaft",
];

export interface AdminBuildingConfiguratorProps {
  /** Optional injected repository client (used in automated unit & RLS tests). */
  repoClient?: BuildingRepoClient;
  /** Initial campuses override if parent dashboard already loaded them. */
  initialCampuses?: readonly Campus[];
  /** Prefer synchronous Egress execution in preview (auto-enabled when Worker is unavailable). */
  preferSynchronousPreview?: boolean;
}

function buildCellStrip(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  const dx = Math.sign(x1 - x0);
  const dy = Math.sign(y1 - y0);
  let cx = x0;
  let cy = y0;
  for (let i = 0; i < 40; i++) {
    cells.push({ x: cx, y: cy });
    if (cx === x1 && cy === y1) break;
    if (cx !== x1) cx += dx;
    if (cy !== y1) cy += dy;
  }
  return cells;
}

export const AdminBuildingConfigurator: React.FC<AdminBuildingConfiguratorProps> = ({
  repoClient,
  initialCampuses,
  preferSynchronousPreview,
}) => {
  const { user, activeInstitution, activeCampus, memberships, isPlatformAdmin } = useAuth();

  const authCtx: TenantAuthContext = useMemo(
    () => ({
      userId: user?.id ?? null,
      institutionId: activeInstitution?.id ?? null,
      campusId: activeCampus?.id ?? null,
      institutionName: activeInstitution?.name,
      campusName: activeCampus?.name,
      institutionVerificationStatus: activeInstitution?.verification_status,
      memberships,
      isPlatformAdmin,
    }),
    [user?.id, activeInstitution, activeCampus, memberships, isPlatformAdmin],
  );

  const readPermission = useMemo(
    () => canReadTenantCampus(authCtx, authCtx.institutionId ?? "", authCtx.campusId),
    [authCtx],
  );
  const writePermission = useMemo(
    () => canAdministerTenantInstitution(authCtx, authCtx.institutionId ?? ""),
    [authCtx],
  );

  const [campuses, setCampuses] = useState<Campus[]>(() => [...(initialCampuses ?? [])]);
  const [selectedCampusId, setSelectedCampusId] = useState<string>(activeCampus?.id ?? "");
  const [storedBuildings, setStoredBuildings] = useState<StoredUniversityBuilding[]>([]);
  const [activeBuildingDbId, setActiveBuildingDbId] = useState<string | undefined>(undefined);
  const [draftBlueprint, setDraftBlueprint] = useState<UniversityBlueprint>(() =>
    createTemplateUniversityBlueprint({
      institutionId: activeInstitution?.id ?? "draft-institution",
      institutionName: activeInstitution?.name ?? "University Institution",
      campusName: activeCampus?.name ?? "Main Campus",
      buildingName: "Academic Block A",
      buildingCode: "ACAD-A",
      suffix: "init",
    }),
  );
  const [draftHazards, setDraftHazards] = useState<BuildingHazardPlacement[]>([]);
  const [activeFloorId, setActiveFloorId] = useState<string>(
    () => draftBlueprint.floors[0]?.floorId ?? "",
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [repoMessage, setRepoMessage] = useState<string | null>(null);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<readonly string[]>([]);
  const [previewNonce, setPreviewNonce] = useState(0);

  // Quick editor form states
  const [newRoomNum, setNewRoomNum] = useState("199");
  const [newRoomName, setNewRoomName] = useState("Preparedness Seminar Room");
  const [newRoomType, setNewRoomType] = useState<RoomType>("classroom");
  const [newRoomCapacity, setNewRoomCapacity] = useState(24);
  const newRoomBounds = { x0: 14, y0: 4, x1: 24, y1: 12 };

  const [newDoorRoomA, setNewDoorRoomA] = useState("");
  const [newDoorRoomB, setNewDoorRoomB] = useState("OUTSIDE");
  const [newDoorAccessible, setNewDoorAccessible] = useState(true);
  const newDoorCells = { x0: 27, y0: 27, x1: 30, y1: 27 };

  const [newAssemblyName, setNewAssemblyName] = useState("West Quadrangle Assembly Yard");
  const [newAssemblyRole, setNewAssemblyRole] = useState<AssemblyPointSpec["role"]>("muster");

  const [newHazardLabel, setNewHazardLabel] = useState("Laboratory Solvent Ignition Point");
  const [newHazardKind, setNewHazardKind] = useState<HazardMarker["kind"]>("fire");

  const [newFloorName, setNewFloorName] = useState("Upper Research Floor");
  const [newFloorNumber, setNewFloorNumber] = useState(2);

  const loadFromRepository = useCallback(
    async (campusOverride?: string) => {
      if (!readPermission.allowed || !authCtx.institutionId) {
        return;
      }
      setIsLoading(true);
      setRepoError(null);
      try {
        const campusListResp = await listCampusesForTenant(authCtx, repoClient);
        const resolvedCampuses =
          campusListResp.ok && campusListResp.data && campusListResp.data.length > 0
            ? campusListResp.data
            : activeCampus
              ? [activeCampus]
              : [];
        if (resolvedCampuses.length > 0) {
          setCampuses(resolvedCampuses);
        }

        const targetCampus =
          campusOverride ||
          selectedCampusId ||
          resolvedCampuses[0]?.id ||
          authCtx.campusId ||
          "";
        if (targetCampus) {
          setSelectedCampusId(targetCampus);
        }

        const resp = await loadCampusBuildingsForTenant(authCtx, targetCampus, repoClient);
        setDiagnostics(resp.diagnostics);
        if (!resp.ok) {
          setRepoError(resp.error ?? "Unable to load campus buildings.");
          setStoredBuildings([]);
          return;
        }
        const loaded = resp.data ?? [];
        setStoredBuildings(loaded);
        if (loaded.length > 0) {
          const first = loaded[0]!;
          setActiveBuildingDbId(first.buildingDbId);
          setDraftBlueprint(first.blueprint);
          setDraftHazards([...first.hazards]);
          setActiveFloorId(first.blueprint.floors[0]?.floorId ?? "");
          setSelectedRoomId(first.blueprint.floors[0]?.rooms[0]?.id ?? "");
          setRepoMessage(`Loaded ${loaded.length} persisted building configuration(s) from database.`);
          setPreviewNonce((n) => n + 1);
        } else {
          setActiveBuildingDbId(undefined);
          setRepoMessage(
            "No persisted buildings found on this campus yet. Customize the starter template below and save.",
          );
        }
      } finally {
        setIsLoading(false);
      }
    },
    [authCtx, activeCampus, readPermission.allowed, repoClient, selectedCampusId],
  );

  useEffect(() => {
    void loadFromRepository();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authCtx.userId, authCtx.institutionId, authCtx.campusId]);

  const activeFloor: FloorBlueprintSpec | undefined = useMemo(
    () => draftBlueprint.floors.find((f) => f.floorId === activeFloorId) ?? draftBlueprint.floors[0],
    [draftBlueprint.floors, activeFloorId],
  );

  const selectedRoom: RectRoomSpec | undefined = useMemo(
    () => activeFloor?.rooms.find((r) => r.id === selectedRoomId) ?? activeFloor?.rooms[0],
    [activeFloor, selectedRoomId],
  );

  const compilationCheck = useMemo(() => {
    try {
      compileBlueprint(draftBlueprint);
      return { valid: true as const };
    } catch (err: unknown) {
      return {
        valid: false as const,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [draftBlueprint]);

  const handleCreateNewTemplateBuilding = () => {
    const campusObj = campuses.find((c) => c.id === selectedCampusId) ?? activeCampus;
    const count = storedBuildings.length + 1;
    const fresh = createTemplateUniversityBlueprint({
      institutionId: activeInstitution?.id ?? "draft-institution",
      institutionName: activeInstitution?.name ?? "University Institution",
      campusName: campusObj?.name ?? "Main Campus",
      buildingName: `Academic Block ${count}`,
      buildingCode: `BLDG-0${count}`,
      suffix: `b${count}`,
    });
    setActiveBuildingDbId(undefined);
    setDraftBlueprint(fresh);
    setDraftHazards([]);
    setActiveFloorId(fresh.floors[0]?.floorId ?? "");
    setSelectedRoomId(fresh.floors[0]?.rooms[0]?.id ?? "");
    setRepoMessage(`Created unsaved draft '${fresh.buildingName}'. Click Save Building to persist.`);
    setPreviewNonce((n) => n + 1);
  };

  const handleSaveBuilding = async () => {
    if (!writePermission.allowed) {
      const msg = writePermission.reason ?? "Administrator permission is required to save.";
      setRepoError(msg);
      toast.error(msg);
      return;
    }
    const targetCampus = selectedCampusId || activeCampus?.id || "";
    if (!targetCampus) {
      setRepoError("Select a campus before saving a building.");
      return;
    }

    setIsSaving(true);
    setRepoError(null);
    try {
      const result = await saveUniversityBlueprintToDb(
        authCtx,
        {
          targetCampusId: targetCampus,
          ...(activeBuildingDbId ? { buildingDbId: activeBuildingDbId } : {}),
          blueprint: draftBlueprint,
          hazards: draftHazards,
        },
        repoClient,
      );

      if (!result.ok || !result.data) {
        const msg = result.error ?? "Failed saving building configuration.";
        setRepoError(msg);
        toast.error(msg);
        return;
      }

      const saved = result.data;
      setActiveBuildingDbId(saved.buildingDbId);
      setDraftBlueprint(saved.blueprint);
      setDraftHazards([...saved.hazards]);
      setStoredBuildings((prev) => {
        const exists = prev.some((b) => b.buildingDbId === saved.buildingDbId);
        return exists
          ? prev.map((b) => (b.buildingDbId === saved.buildingDbId ? saved : b))
          : [...prev, saved];
      });
      setRepoMessage(`Saved '${saved.blueprint.buildingName}' cleanly to Supabase tables.`);
      toast.success(`Saved '${saved.blueprint.buildingName}' configuration.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBuilding = async () => {
    if (!activeBuildingDbId || !selectedCampusId) return;
    if (!writePermission.allowed) {
      toast.error(writePermission.reason ?? "Forbidden");
      return;
    }
    const resp = await deleteCampusBuildingForTenant(
      authCtx,
      selectedCampusId,
      activeBuildingDbId,
      repoClient,
    );
    if (!resp.ok) {
      setRepoError(resp.error ?? "Failed deleting building.");
      return;
    }
    toast.success("Building deleted from campus registry.");
    await loadFromRepository(selectedCampusId);
  };

  const handleAddFloor = () => {
    if (!writePermission.allowed) return;
    if (draftBlueprint.floors.some((f) => f.floorNumber === newFloorNumber)) {
      toast.error(`Floor ${newFloorNumber} already exists.`);
      return;
    }
    const baseFloor = draftBlueprint.floors[draftBlueprint.floors.length - 1];
    const nextFloorId = `floor-${newFloorNumber}-${Date.now().toString(36)}`;
    const clonedRooms: RectRoomSpec[] = (baseFloor?.rooms ?? []).map((r) => ({
      ...r,
      id: `f${newFloorNumber}-${r.id}`,
      floorId: nextFloorId,
      roomNumber: `${newFloorNumber}${r.roomNumber.slice(-2)}`,
    }));
    const idMap = new Map(
      (baseFloor?.rooms ?? []).map((r, i) => [r.id, clonedRooms[i]!.id] as const),
    );
    const clonedDoors = (baseFloor?.doors ?? [])
      .filter((d) => !d.isExit)
      .map((d) => ({
        ...d,
        id: `f${newFloorNumber}-${d.id}`,
        floorId: nextFloorId,
        roomIdA: d.roomIdA === "OUTSIDE" ? "OUTSIDE" : (idMap.get(d.roomIdA) ?? d.roomIdA),
        roomIdB: d.roomIdB === "OUTSIDE" ? "OUTSIDE" : (idMap.get(d.roomIdB) ?? d.roomIdB),
      }));

    const addedFloor: FloorBlueprintSpec = {
      floorId: nextFloorId,
      floorNumber: newFloorNumber,
      name: newFloorName.trim() || `Floor ${newFloorNumber}`,
      elevationM: newFloorNumber * 3.5,
      ceilingHeightM: baseFloor?.ceilingHeightM ?? 3.2,
      widthCells: baseFloor?.widthCells ?? 56,
      heightCells: baseFloor?.heightCells ?? 36,
      rooms: clonedRooms,
      doors: clonedDoors,
    };

    setDraftBlueprint((prev) => ({
      ...prev,
      floors: [...prev.floors, addedFloor].sort((a, b) => a.floorNumber - b.floorNumber),
    }));
    setActiveFloorId(nextFloorId);
    setNewFloorNumber((n) => n + 1);
    setPreviewNonce((n) => n + 1);
  };

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFloor || !writePermission.allowed) return;
    const room: RectRoomSpec = {
      id: `rm-${activeFloor.floorNumber}-${Date.now().toString(36)}`,
      floorId: activeFloor.floorId,
      roomNumber: newRoomNum.trim() || `R-${activeFloor.rooms.length + 1}`,
      name: newRoomName.trim() || "Configured Room",
      kind: "room",
      dbRoomType: newRoomType,
      capacity: Math.max(1, Number(newRoomCapacity) || 20),
      defaultOccupants: Math.min(8, Math.max(1, Number(newRoomCapacity) || 6)),
      capabilities: newRoomType === "laboratory" ? ["chemistry_lab", "eyewash"] : ["classroom"],
      x0: newRoomBounds.x0,
      y0: newRoomBounds.y0,
      x1: newRoomBounds.x1,
      y1: newRoomBounds.y1,
    };
    setDraftBlueprint((prev) => addRoomToBlueprintFloor(prev, activeFloor.floorId, room));
    setSelectedRoomId(room.id);
    setPreviewNonce((n) => n + 1);
  };

  const handleAddDoor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFloor || !writePermission.allowed) return;
    const roomA = newDoorRoomA || activeFloor.rooms[0]?.id;
    if (!roomA) return;
    const cells = buildCellStrip(
      newDoorCells.x0,
      newDoorCells.y0,
      newDoorCells.x1,
      newDoorCells.y1,
    );
    const doorId = `door-${activeFloor.floorNumber}-${Date.now().toString(36)}`;
    setDraftBlueprint((prev) =>
      upsertDoorInBlueprintFloor(prev, activeFloor.floorId, {
        id: doorId,
        floorId: activeFloor.floorId,
        roomIdA: roomA,
        roomIdB: newDoorRoomB || "OUTSIDE",
        isWindow: false,
        isExit: newDoorRoomB === "OUTSIDE",
        isAccessible: newDoorAccessible,
        open: true,
        cells,
      }),
    );
    setPreviewNonce((n) => n + 1);
  };

  const handleAddAssemblyPoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!writePermission.allowed || !newAssemblyName.trim()) return;
    setDraftBlueprint((prev) =>
      addAssemblyPointToBlueprint(prev, {
        id: `ap-${Date.now().toString(36)}`,
        name: newAssemblyName.trim(),
        role: newAssemblyRole,
      }),
    );
  };

  const handleAddHazard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFloor || !writePermission.allowed || !newHazardLabel.trim()) return;
    setDraftHazards((prev) => [
      ...prev,
      {
        id: `haz-${Date.now().toString(36)}`,
        floorId: activeFloor.floorId,
        label: newHazardLabel.trim(),
        kind: newHazardKind,
      },
    ]);
  };

  return (
    <div className="space-y-6" data-testid="admin-building-configurator">
      {/* Authorization / Verification Notice */}
      {!writePermission.allowed && (
        <div
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
          data-testid="admin-rls-guard-banner"
        >
          <Lock className="size-4 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">Read-Only / Verification Gate Active (PostgreSQL RLS)</p>
            <p className="mt-0.5 text-amber-900/90">
              {writePermission.reason ??
                "Only verified Institution Administrators may persist infrastructure changes."}
            </p>
          </div>
        </div>
      )}

      {/* Top Campus + Building Selector & Save Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Building2 className="size-4 text-purple-700" />
              <span>Multi-Building Egress Configuration & Floor Plan Studio</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Stored in normalized PostgreSQL tables (<code>campus_buildings</code>,{" "}
              <code>building_floors</code>, <code>floor_rooms</code>, <code>emergency_exits</code>,{" "}
              <code>evacuation_routes</code>) with versioned <code>readySphereEgress</code> v1
              payloads.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadFromRepository()}
              disabled={isLoading || !readPermission.allowed}
              data-testid="admin-reload-buildings-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Reload from DB</span>
            </button>

            <button
              type="button"
              onClick={handleCreateNewTemplateBuilding}
              disabled={!writePermission.allowed}
              data-testid="admin-new-building-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="size-3.5" />
              <span>New Building</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveBuilding()}
              disabled={isSaving || !writePermission.allowed || !compilationCheck.valid}
              data-testid="admin-save-building-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-purple-800 disabled:opacity-50 cursor-pointer"
            >
              <Save className="size-3.5" />
              <span>{isSaving ? "Saving..." : "Save Building"}</span>
            </button>

            {activeBuildingDbId && (
              <button
                type="button"
                onClick={() => void handleDeleteBuilding()}
                disabled={!writePermission.allowed}
                data-testid="admin-delete-building-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        {/* Campus & Building Identity Inputs */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">
              Target Campus
            </label>
            <select
              value={selectedCampusId}
              onChange={(e) => {
                setSelectedCampusId(e.target.value);
                void loadFromRepository(e.target.value);
              }}
              data-testid="admin-campus-select"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            >
              {campuses.length === 0 ? (
                <option value={activeCampus?.id ?? ""}>{activeCampus?.name ?? "Default Campus"}</option>
              ) : (
                campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">
              Saved Campus Buildings ({storedBuildings.length})
            </label>
            <select
              value={activeBuildingDbId ?? "__draft__"}
              onChange={(e) => {
                const picked = storedBuildings.find((b) => b.buildingDbId === e.target.value);
                if (picked) {
                  setActiveBuildingDbId(picked.buildingDbId);
                  setDraftBlueprint(picked.blueprint);
                  setDraftHazards([...picked.hazards]);
                  setActiveFloorId(picked.blueprint.floors[0]?.floorId ?? "");
                  setSelectedRoomId(picked.blueprint.floors[0]?.rooms[0]?.id ?? "");
                  setPreviewNonce((n) => n + 1);
                }
              }}
              data-testid="admin-building-select"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            >
              {!activeBuildingDbId && (
                <option value="__draft__">Unsaved Draft: {draftBlueprint.buildingName}</option>
              )}
              {storedBuildings.map((b) => (
                <option key={b.buildingDbId} value={b.buildingDbId}>
                  {b.blueprint.buildingName} ({b.blueprint.buildingCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">
              Building Name
            </label>
            <input
              type="text"
              value={draftBlueprint.buildingName}
              onChange={(e) =>
                setDraftBlueprint((prev) => ({ ...prev, buildingName: e.target.value }))
              }
              data-testid="admin-building-name-input"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">
              Building Code
            </label>
            <input
              type="text"
              value={draftBlueprint.buildingCode}
              onChange={(e) =>
                setDraftBlueprint((prev) => ({ ...prev, buildingCode: e.target.value }))
              }
              data-testid="admin-building-code-input"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
          </div>
        </div>

        {/* Status / Validation / Diagnostics */}
        {repoError && (
          <div
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-center gap-2"
            data-testid="admin-repo-error"
          >
            <ShieldAlert className="size-4 shrink-0" />
            <span>{repoError}</span>
          </div>
        )}
        {repoMessage && !repoError && (
          <div
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2"
            data-testid="admin-repo-status"
          >
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{repoMessage}</span>
          </div>
        )}
        {!compilationCheck.valid && (
          <div
            className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center gap-2"
            data-testid="admin-compile-warning"
          >
            <AlertTriangle className="size-4 shrink-0" />
            <span>Blueprint geometry check failed: {compilationCheck.error}</span>
          </div>
        )}
        {diagnostics.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            {diagnostics.map((d, i) => (
              <p key={i}>• {d}</p>
            ))}
          </div>
        )}
      </div>

      {/* Main Editor Grid: Controls Left, Live EgressFloorCanvas Right */}
      <div className="grid gap-6 xl:grid-cols-[1.05fr_1.25fr]">
        <div className="space-y-5">
          {/* 1. Floors Management */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Layers className="size-3.5 text-purple-600" />
                <span>Building Floors ({draftBlueprint.floors.length})</span>
              </h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {draftBlueprint.floors.map((f) => (
                <button
                  key={f.floorId}
                  type="button"
                  onClick={() => {
                    setActiveFloorId(f.floorId);
                    setSelectedRoomId(f.rooms[0]?.id ?? "");
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    f.floorId === activeFloor?.floorId
                      ? "bg-purple-700 text-white border-purple-700"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  F{f.floorNumber}: {f.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2 pt-1 border-t border-slate-100">
              <div>
                <label className="text-[10px] font-semibold text-slate-500 block">Floor #</label>
                <input
                  type="number"
                  value={newFloorNumber}
                  onChange={(e) => setNewFloorNumber(Number(e.target.value))}
                  className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="text-[10px] font-semibold text-slate-500 block">Floor Name</label>
                <input
                  type="text"
                  value={newFloorName}
                  onChange={(e) => setNewFloorName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleAddFloor}
                disabled={!writePermission.allowed}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                + Add Floor
              </button>
            </div>
          </div>

          {/* 2. Rooms & Capacities Editor */}
          {activeFloor && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                Rooms on {activeFloor.name} ({activeFloor.rooms.length})
              </h4>

              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {activeFloor.rooms.map((room) => (
                  <div
                    key={room.id}
                    className={`flex items-center justify-between px-3 py-2 text-xs ${
                      room.id === selectedRoom?.id ? "bg-purple-50/70" : "bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <span className="font-bold text-slate-900">
                        {room.roomNumber} · {room.name}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {room.kind} ({room.dbRoomType}) · cap {room.capacity} · def {room.defaultOccupants}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!writePermission.allowed}
                      onClick={() => {
                        setDraftBlueprint((prev) =>
                          removeRoomFromBlueprintFloor(prev, activeFloor.floorId, room.id),
                        );
                        setPreviewNonce((n) => n + 1);
                      }}
                      title="Remove room"
                      className="text-slate-400 hover:text-red-600 p-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {selectedRoom && (
                <div className="rounded-xl border border-purple-100 bg-purple-50/40 p-3 space-y-2">
                  <p className="text-[11px] font-bold text-purple-900">
                    Edit Selected Room ({selectedRoom.roomNumber})
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      aria-label="Selected room name"
                      value={selectedRoom.name}
                      onChange={(e) => {
                        setDraftBlueprint((prev) =>
                          updateRoomInBlueprintFloor(prev, activeFloor.floorId, selectedRoom.id, {
                            name: e.target.value,
                          }),
                        );
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <select
                      aria-label="Selected room type"
                      value={selectedRoom.dbRoomType}
                      onChange={(e) => {
                        setDraftBlueprint((prev) =>
                          updateRoomInBlueprintFloor(prev, activeFloor.floorId, selectedRoom.id, {
                            dbRoomType: e.target.value as RoomType,
                          }),
                        );
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {ROOM_TYPES.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      aria-label="Selected room capacity"
                      min={0}
                      max={300}
                      value={selectedRoom.capacity}
                      onChange={(e) => {
                        setDraftBlueprint((prev) =>
                          updateRoomInBlueprintFloor(prev, activeFloor.floorId, selectedRoom.id, {
                            capacity: Math.max(0, Number(e.target.value) || 0),
                          }),
                        );
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {ALL_CAPABILITIES.map((cap) => {
                      const active = selectedRoom.capabilities.includes(cap);
                      return (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => {
                            const nextCaps = active
                              ? selectedRoom.capabilities.filter((c) => c !== cap)
                              : [...selectedRoom.capabilities, cap];
                            setDraftBlueprint((prev) =>
                              updateRoomInBlueprintFloor(prev, activeFloor.floorId, selectedRoom.id, {
                                capabilities: nextCaps,
                              }),
                            );
                          }}
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border cursor-pointer ${
                            active
                              ? "bg-purple-700 text-white border-purple-700"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {cap}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <form onSubmit={handleAddRoom} className="grid gap-2 sm:grid-cols-5 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  placeholder="Room #"
                  value={newRoomNum}
                  onChange={(e) => setNewRoomNum(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Room Name"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={newRoomCapacity}
                  onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
                <button
                  type="submit"
                  disabled={!writePermission.allowed}
                  data-testid="admin-add-room-btn"
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  + Room
                </button>
              </form>
            </div>
          )}

          {/* 3. Corridors, Doors, Stairs & Exits */}
          {activeFloor && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                Doors, Stairs & Emergency Exits ({activeFloor.doors.length})
              </h4>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {activeFloor.doors.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-slate-900">{d.id}</span>
                      <span className="text-slate-500 ml-1.5">
                        ({d.roomIdA} ↔ {d.roomIdB})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!writePermission.allowed}
                        onClick={() => {
                          setDraftBlueprint((prev) =>
                            updateDoorInBlueprintFloor(prev, activeFloor.floorId, d.id, {
                              open: !d.open,
                            }),
                          );
                          setPreviewNonce((n) => n + 1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold border cursor-pointer ${
                          d.open
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {d.open ? <DoorOpen className="size-3" /> : <DoorClosed className="size-3" />}
                        <span>{d.open ? "Open" : "Blocked"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!writePermission.allowed}
                        onClick={() => {
                          setDraftBlueprint((prev) =>
                            updateDoorInBlueprintFloor(prev, activeFloor.floorId, d.id, {
                              isExit: !d.isExit,
                            }),
                          );
                          setPreviewNonce((n) => n + 1);
                        }}
                        className={`rounded-md px-2 py-0.5 font-semibold border cursor-pointer ${
                          d.isExit
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        }`}
                      >
                        {d.isExit ? "Exit" : "Interior"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddDoor} className="grid gap-2 sm:grid-cols-4 pt-2 border-t border-slate-100 text-xs">
                <select
                  value={newDoorRoomA || activeFloor.rooms[0]?.id || ""}
                  onChange={(e) => setNewDoorRoomA(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1"
                >
                  {activeFloor.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber}
                    </option>
                  ))}
                </select>
                <select
                  value={newDoorRoomB}
                  onChange={(e) => setNewDoorRoomB(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1"
                >
                  <option value="OUTSIDE">OUTSIDE (Exit)</option>
                  {activeFloor.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newDoorAccessible}
                    onChange={(e) => setNewDoorAccessible(e.target.checked)}
                  />
                  Accessible
                </label>
                <button
                  type="submit"
                  disabled={!writePermission.allowed}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  + Add Exit/Door
                </button>
              </form>
            </div>
          )}

          {/* 4. Assembly Points & Hazard Locations */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <MapPin className="size-3.5 text-emerald-600" />
                <span>Assembly Points ({draftBlueprint.assemblyPoints.length})</span>
              </h4>
              <ul className="space-y-1 text-xs">
                {draftBlueprint.assemblyPoints.map((ap) => (
                  <li
                    key={ap.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="font-medium text-slate-800 truncate">{ap.name}</span>
                    <span className="text-[10px] font-mono uppercase text-slate-500 ml-2">
                      {ap.role}
                    </span>
                  </li>
                ))}
              </ul>
              <form onSubmit={handleAddAssemblyPoint} className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={newAssemblyName}
                  onChange={(e) => setNewAssemblyName(e.target.value)}
                  placeholder="Assembly point label"
                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newAssemblyRole}
                    onChange={(e) => setNewAssemblyRole(e.target.value as AssemblyPointSpec["role"])}
                    className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  >
                    {ASSEMBLY_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!writePermission.allowed}
                    className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Flame className="size-3.5 text-orange-600" />
                <span>Scenario Hazards ({draftHazards.length})</span>
              </h4>
              <ul className="space-y-1 text-xs">
                {draftHazards.length === 0 ? (
                  <li className="text-[11px] text-slate-400">
                    No floor-specific hazard overrides staged yet.
                  </li>
                ) : (
                  draftHazards.map((hz) => (
                    <li
                      key={hz.id}
                      className="flex items-center justify-between rounded-lg bg-orange-50/70 px-2.5 py-1.5 text-orange-950"
                    >
                      <span className="truncate">{hz.label}</span>
                      <button
                        type="button"
                        onClick={() => setDraftHazards((prev) => prev.filter((x) => x.id !== hz.id))}
                        className="text-orange-700 hover:text-red-700 ml-2 cursor-pointer"
                      >
                        ×
                      </button>
                    </li>
                  ))
                )}
              </ul>
              <form onSubmit={handleAddHazard} className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={newHazardLabel}
                  onChange={(e) => setNewHazardLabel(e.target.value)}
                  placeholder="Hazard description"
                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newHazardKind}
                    onChange={(e) => setNewHazardKind(e.target.value as HazardMarker["kind"])}
                    className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  >
                    {HAZARD_KINDS.map((hk) => (
                      <option key={hk} value={hk}>
                        {hk}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!writePermission.allowed}
                    className="rounded-lg bg-orange-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                  >
                    Place
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Live Shared EgressFloorCanvas Preview */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
              Live Egress Digital-Twin Preview
            </h4>
            <button
              type="button"
              onClick={() => setPreviewNonce((n) => n + 1)}
              className="text-xs font-semibold text-purple-700 hover:underline cursor-pointer"
            >
              Recompile Preview
            </button>
          </div>
          {compilationCheck.valid ? (
            <EgressFloorCanvas
              key={`${draftBlueprint.id}:${previewNonce}`}
              blueprint={draftBlueprint}
              hazardMarkers={draftHazards}
              preferSynchronous={preferSynchronousPreview ?? typeof Worker === "undefined"}
              onRoomSelect={(rm) => setSelectedRoomId(rm.id)}
            />
          ) : (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-xs text-amber-900">
              Resolve blueprint topology errors to render live EgressFloorCanvas preview:{" "}
              {compilationCheck.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
