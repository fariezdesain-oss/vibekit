import { describe, expect, it } from "vitest";
import {
  EMPTY_NAV_MEMORY,
  applyMobileNavVisit,
  reconcileMobileNavProjects,
  resolveMobileNavTargets,
  resolvePublicMobileNav,
} from "@/lib/mobile-nav-memory";

describe("mobile-nav-memory", () => {
  it("returns directly to single project VibeKit stage or DesignKit from global pages based on activeWorkspace", () => {
    let memory = reconcileMobileNavProjects(EMPTY_NAV_MEMORY, ["proj-a"]);
    memory = applyMobileNavVisit(memory, "/app/p/proj-a/prd", "");

    // Coming from VibeKit stage, Slot 1 displays VibeKit and returns to /app/p/proj-a/prd
    const fromApp = resolveMobileNavTargets({
      pathname: "/app",
      memory,
    });
    expect(fromApp.activeWorkspace).toBe("vibekit");
    expect(fromApp.isOnWorkspaceSlot).toBe(false);
    expect(fromApp.switcherHref).toBe("/app/p/proj-a/prd");
    expect(fromApp.connectHref).toBe("/app/connect?projectId=proj-a");

    // Coming from DesignKit, Slot 1 displays DesignKit and returns directly to single project /designkit/p/proj-a
    memory = applyMobileNavVisit(memory, "/designkit/p/proj-a", "");
    const fromSettings = resolveMobileNavTargets({
      pathname: "/app/settings",
      memory,
    });
    expect(fromSettings.activeWorkspace).toBe("designkit");
    expect(fromSettings.switcherHref).toBe("/designkit/p/proj-a");
  });

  it("routes DesignKit on global pages to /designkit list when user has 2 or more projects", () => {
    let memory = applyMobileNavVisit(
      EMPTY_NAV_MEMORY,
      "/designkit/p/proj-b",
      "",
    );
    memory = reconcileMobileNavProjects(memory, ["proj-a", "proj-b"]);

    const fromApp = resolveMobileNavTargets({
      pathname: "/app",
      memory,
    });
    expect(fromApp.activeWorkspace).toBe("designkit");
    expect(fromApp.switcherHref).toBe("/designkit");
    expect(fromApp.connectHref).toBe("/designkit/connect");

    const fromSettings = resolveMobileNavTargets({
      pathname: "/app/settings",
      memory,
    });
    expect(fromSettings.activeWorkspace).toBe("designkit");
    expect(fromSettings.switcherHref).toBe("/designkit");
  });

  it("displays current workspace name on Slot 1 and toggles between VibeKit active stage and DesignKit for each project", () => {
    let memory = applyMobileNavVisit(EMPTY_NAV_MEMORY, "/app/p/proj-a/prd", "");
    memory = applyMobileNavVisit(memory, "/app/p/proj-b/tasks", "");
    memory = reconcileMobileNavProjects(memory, ["proj-a", "proj-b"]);

    const insideVibeB = resolveMobileNavTargets({
      pathname: "/app/p/proj-b/tasks",
      memory,
    });
    expect(insideVibeB.activeWorkspace).toBe("vibekit");
    expect(insideVibeB.isOnWorkspaceSlot).toBe(true);
    expect(insideVibeB.switcherHref).toBe("/designkit/p/proj-b");

    const insideDesignB = resolveMobileNavTargets({
      pathname: "/designkit/p/proj-b",
      memory,
    });
    expect(insideDesignB.activeWorkspace).toBe("designkit");
    expect(insideDesignB.isOnWorkspaceSlot).toBe(true);
    expect(insideDesignB.switcherHref).toBe("/app/p/proj-b/tasks");

    const insideDesignA = resolveMobileNavTargets({
      pathname: "/designkit/p/proj-a",
      memory,
    });
    expect(insideDesignA.activeWorkspace).toBe("designkit");
    expect(insideDesignA.switcherHref).toBe("/app/p/proj-a/prd");
  });

  it("respects explicit ?projectId query parameter on connect page even with multiple projects", () => {
    let memory = applyMobileNavVisit(
      EMPTY_NAV_MEMORY,
      "/designkit/p/proj-b",
      "",
    );
    memory = reconcileMobileNavProjects(memory, ["proj-a", "proj-b"]);

    const fromConnectB = resolveMobileNavTargets({
      pathname: "/designkit/connect",
      search: "?projectId=proj-b",
      memory,
    });
    expect(fromConnectB.activeWorkspace).toBe("designkit");
    expect(fromConnectB.switcherHref).toBe("/designkit/p/proj-b");
    expect(fromConnectB.connectHref).toBe("/designkit/connect?projectId=proj-b");
  });

  it("prunes deleted projects from stage memory and resets cleanly when all projects are deleted", () => {
    let memory = applyMobileNavVisit(EMPTY_NAV_MEMORY, "/app/p/proj-a/map", "");
    memory = applyMobileNavVisit(memory, "/app/p/proj-b/tasks", "");
    memory = reconcileMobileNavProjects(memory, ["proj-a", "proj-b"]);

    memory = reconcileMobileNavProjects(memory, ["proj-a"]);
    expect(memory.lastStageByProject["proj-b"]).toBeUndefined();
    expect(memory.lastStageByProject["proj-a"]).toBe("/app/p/proj-a/map");
    expect(memory.lastProjectId).toBe("proj-a");
    expect(memory.onlyProjectId).toBe("proj-a");
    expect(memory.knownProjectCount).toBe(1);

    memory = reconcileMobileNavProjects(memory, []);
    expect(memory.lastProjectId).toBeNull();
    expect(memory.onlyProjectId).toBeNull();
    expect(memory.knownProjectCount).toBe(0);
    expect(memory.lastStageByProject).toEqual({});

    const afterDeleteAll = resolveMobileNavTargets({
      pathname: "/designkit",
      memory,
    });
    expect(afterDeleteAll.activeWorkspace).toBe("designkit");
    expect(afterDeleteAll.switcherHref).toBe("/app");
  });

  it("never changes displayed workspace name across Ide, Connect, or Settings", () => {
    // 1. User is in VibeKit project tasks -> Slot 1 shows "VibeKit"
    let memory = applyMobileNavVisit(
      EMPTY_NAV_MEMORY,
      "/app/p/proj-a/tasks",
      "",
    );
    expect(memory.lastWorkspace).toBe("vibekit");

    // Clicking Ide, Connect, or Settings keeps Slot 1 as "VibeKit" and routes back to /app/p/proj-a/tasks
    for (const [path, search] of [
      ["/app", ""],
      ["/app/connect", "?projectId=proj-a"],
      ["/app/settings", ""],
    ] as const) {
      memory = applyMobileNavVisit(memory, path, search);
      expect(memory.lastWorkspace).toBe("vibekit");
      const targets = resolveMobileNavTargets({
        pathname: path,
        search,
        memory,
      });
      expect(targets.activeWorkspace).toBe("vibekit");
      expect(targets.isOnWorkspaceSlot).toBe(false);
      expect(targets.switcherHref).toBe("/app/p/proj-a/tasks");
    }

    // 2. User switches to DesignKit -> Slot 1 shows "DesignKit"
    memory = applyMobileNavVisit(memory, "/designkit/p/proj-a", "");
    expect(memory.lastWorkspace).toBe("designkit");

    // Clicking Ide, Connect, or Settings keeps Slot 1 as "DesignKit"
    for (const [path, search] of [
      ["/app", ""],
      ["/designkit/connect", "?projectId=proj-a"],
      ["/app/settings", ""],
    ] as const) {
      memory = applyMobileNavVisit(memory, path, search);
      expect(memory.lastWorkspace).toBe("designkit");
      const targets = resolveMobileNavTargets({
        pathname: path,
        search,
        memory,
      });
      expect(targets.activeWorkspace).toBe("designkit");
      expect(targets.isOnWorkspaceSlot).toBe(false);
      expect(targets.switcherHref).toBe("/designkit/p/proj-a");
    }
  });

  it("resolves public mobile nav visibility, active slot, and cross-route links across /, /login, /register, and app routes", () => {
    expect(resolvePublicMobileNav({ pathname: "/" })).toEqual({
      visible: true,
      isMarketing: true,
      isAuth: false,
      activeSlot: 0,
      homeHref: "#top",
      flowHref: "#alur",
      loginHref: "/login",
      registerHref: "/register",
    });

    expect(
      resolvePublicMobileNav({ pathname: "/", marketingAnchorSlot: 1 }),
    ).toEqual({
      visible: true,
      isMarketing: true,
      isAuth: false,
      activeSlot: 1,
      homeHref: "#top",
      flowHref: "#alur",
      loginHref: "/login",
      registerHref: "/register",
    });

    expect(resolvePublicMobileNav({ pathname: "/login" })).toEqual({
      visible: true,
      isMarketing: false,
      isAuth: true,
      activeSlot: 3,
      homeHref: "/",
      flowHref: "/#alur",
      loginHref: "/login",
      registerHref: "/register",
    });

    expect(resolvePublicMobileNav({ pathname: "/register" })).toEqual({
      visible: true,
      isMarketing: false,
      isAuth: true,
      activeSlot: 4,
      homeHref: "/",
      flowHref: "/#alur",
      loginHref: "/login",
      registerHref: "/register",
    });

    for (const hiddenPath of ["/app", "/designkit", "/oauth/authorize"]) {
      expect(resolvePublicMobileNav({ pathname: hiddenPath }).visible).toBe(
        false,
      );
    }
  });
});
