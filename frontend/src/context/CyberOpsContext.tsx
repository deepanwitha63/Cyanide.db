"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { fetchProjects } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { DEMO_USER_ID, type Project } from "@/lib/types";

const STORAGE_KEYS = {
  userId: "cyberops_user_id",
  userEmail: "cyberops_user_email",
  demoMode: "cyberops_demo_mode",
  activeProjectId: "cyberops_active_project_id",
  activeProjectData: "cyberops_active_project_data",
};

interface CyberOpsContextValue {
  hydrated: boolean;
  userId: string | null;
  userEmail: string | null;
  isDemoMode: boolean;
  projects: Project[];
  activeProject: Project | null;
  loadingProjects: boolean;
  projectsError: string | null;
  setSessionUser: (params: {
    userId: string;
    email: string | null;
    demo?: boolean;
  }) => void;
  enterDemoMode: () => void;
  signOut: () => Promise<void>;
  setActiveProject: (project: Project | null) => void;
  refreshProjects: (overrideUserId?: string) => Promise<Project[]>;
  updateActiveProjectState: (updated: Project) => void;
}

const CyberOpsContext = createContext<CyberOpsContextValue | null>(null);

export function CyberOpsProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProjectState] = useState<Project | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const persistActiveProject = useCallback((project: Project | null) => {
    setActiveProjectState(project);
    if (typeof window === "undefined") return;
    if (project) {
      window.localStorage.setItem(STORAGE_KEYS.activeProjectId, project.id);
      window.localStorage.setItem(
        STORAGE_KEYS.activeProjectData,
        JSON.stringify(project)
      );
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.activeProjectId);
      window.localStorage.removeItem(STORAGE_KEYS.activeProjectData);
    }
  }, []);

  // Hydrate state from localStorage + active Supabase session
  useEffect(() => {
    let active = true;

    async function hydrate() {
      if (typeof window === "undefined") return;

      const storedUserId = window.localStorage.getItem(STORAGE_KEYS.userId);
      const storedEmail = window.localStorage.getItem(STORAGE_KEYS.userEmail);
      const storedDemo =
        window.localStorage.getItem(STORAGE_KEYS.demoMode) === "true";
      const storedProjectRaw = window.localStorage.getItem(
        STORAGE_KEYS.activeProjectData
      );

      if (storedProjectRaw) {
        try {
          const parsed = JSON.parse(storedProjectRaw) as Project;
          if (active && parsed?.id) {
            setActiveProjectState(parsed);
          }
        } catch {
          window.localStorage.removeItem(STORAGE_KEYS.activeProjectData);
        }
      }

      if (storedUserId && active) {
        setUserId(storedUserId);
        setUserEmail(storedEmail);
        setIsDemoMode(storedDemo);
      } else if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          const sessionUser = data.session?.user;
          if (sessionUser && active) {
            setUserId(sessionUser.id);
            setUserEmail(sessionUser.email ?? null);
            setIsDemoMode(false);
            window.localStorage.setItem(STORAGE_KEYS.userId, sessionUser.id);
            if (sessionUser.email) {
              window.localStorage.setItem(
                STORAGE_KEYS.userEmail,
                sessionUser.email
              );
            }
            window.localStorage.setItem(STORAGE_KEYS.demoMode, "false");
          }
        } catch {
          // Ignore session lookup errors when Supabase isn't reachable
        }
      }

      if (active) setHydrated(true);
    }

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const refreshProjects = useCallback(
    async (overrideUserId?: string): Promise<Project[]> => {
      const targetUserId = overrideUserId ?? userId;
      if (!targetUserId) {
        setProjects([]);
        return [];
      }

      setLoadingProjects(true);
      setProjectsError(null);
      try {
        const res = await fetchProjects(targetUserId);
        const list = res.projects ?? [];
        setProjects(list);

        // Keep active project synced with server data
        const storedId =
          typeof window !== "undefined"
            ? window.localStorage.getItem(STORAGE_KEYS.activeProjectId)
            : null;
        const matched =
          list.find((p) => p.id === (activeProject?.id ?? storedId)) ??
          list[0] ??
          null;
        persistActiveProject(matched);
        return list;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load projects";
        setProjectsError(message);
        return [];
      } finally {
        setLoadingProjects(false);
      }
    },
    [userId, activeProject?.id, persistActiveProject]
  );

  // Automatically fetch projects whenever userId changes after hydration
  useEffect(() => {
    if (!hydrated || !userId) return;
    void refreshProjects(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, userId]);

  const setSessionUser = useCallback(
    ({
      userId: nextUserId,
      email,
      demo = false,
    }: {
      userId: string;
      email: string | null;
      demo?: boolean;
    }) => {
      setUserId(nextUserId);
      setUserEmail(email);
      setIsDemoMode(demo);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEYS.userId, nextUserId);
        if (email) {
          window.localStorage.setItem(STORAGE_KEYS.userEmail, email);
        } else {
          window.localStorage.removeItem(STORAGE_KEYS.userEmail);
        }
        window.localStorage.setItem(STORAGE_KEYS.demoMode, String(demo));
      }
    },
    []
  );

  const enterDemoMode = useCallback(() => {
    setSessionUser({
      userId: DEMO_USER_ID,
      email: "operator@cyanide.local",
      demo: true,
    });
  }, [setSessionUser]);

  const signOut = useCallback(async () => {
    if (supabase && !isDemoMode) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Proceed with local cleanup
      }
    }
    setUserId(null);
    setUserEmail(null);
    setIsDemoMode(false);
    setProjects([]);
    persistActiveProject(null);
    if (typeof window !== "undefined") {
      Object.values(STORAGE_KEYS).forEach((key) =>
        window.localStorage.removeItem(key)
      );
    }
  }, [isDemoMode, persistActiveProject]);

  const updateActiveProjectState = useCallback(
    (updated: Project) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      if (activeProject?.id === updated.id) {
        persistActiveProject(updated);
      }
    },
    [activeProject?.id, persistActiveProject]
  );

  const value = useMemo<CyberOpsContextValue>(
    () => ({
      hydrated,
      userId,
      userEmail,
      isDemoMode,
      projects,
      activeProject,
      loadingProjects,
      projectsError,
      setSessionUser,
      enterDemoMode,
      signOut,
      setActiveProject: persistActiveProject,
      refreshProjects,
      updateActiveProjectState,
    }),
    [
      hydrated,
      userId,
      userEmail,
      isDemoMode,
      projects,
      activeProject,
      loadingProjects,
      projectsError,
      setSessionUser,
      enterDemoMode,
      signOut,
      persistActiveProject,
      refreshProjects,
      updateActiveProjectState,
    ]
  );

  return (
    <CyberOpsContext.Provider value={value}>
      {children}
    </CyberOpsContext.Provider>
  );
}

export function useCyberOps() {
  const ctx = useContext(CyberOpsContext);
  if (!ctx) {
    throw new Error("useCyberOps must be used inside CyberOpsProvider");
  }
  return ctx;
}
