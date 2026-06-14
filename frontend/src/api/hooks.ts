import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "./client";
import type {
  FilesResponse,
  JobResponse,
  MeshResponse,
  PrinterInfo,
  PrinterStatus,
  PublicConfig,
  StorageList,
  TransferResponse,
} from "./types";

const KEY = {
  health: ["health"] as const,
  publicConfig: ["public-config"] as const,
  info: ["printer", "info"] as const,
  storage: ["printer", "storage"] as const,
  status: ["printer", "status"] as const,
  job: ["printer", "job"] as const,
  transfer: ["printer", "transfer"] as const,
  mesh: ["printer", "mesh"] as const,
  files: (path: string) => ["printer", "files", path] as const,
  cameraStatus: ["camera", "status"] as const,
};

export function useHealth() {
  return useQuery({
    queryKey: KEY.health,
    queryFn: () =>
      api.get<{
        ok: boolean;
        version: string;
        printer_configured: boolean;
        camera_configured: boolean;
      }>("/api/local/health"),
  });
}

export function usePublicConfig() {
  return useQuery({
    queryKey: KEY.publicConfig,
    queryFn: () => api.get<PublicConfig>("/api/local/config/public"),
    staleTime: 60_000,
  });
}

export function usePrinterInfo() {
  return useQuery({
    queryKey: KEY.info,
    queryFn: () => api.get<PrinterInfo>("/api/local/printer/info"),
    staleTime: 5 * 60_000,
    retry: 0,
  });
}

export function usePrinterStorage() {
  return useQuery({
    queryKey: KEY.storage,
    queryFn: () => api.get<StorageList>("/api/local/printer/storage"),
    staleTime: 30_000,
    retry: 0,
  });
}

export function usePrinterStatus(intervalSeconds = 1.5) {
  return useQuery({
    queryKey: KEY.status,
    queryFn: () => api.get<PrinterStatus>("/api/local/printer/status"),
    refetchInterval: intervalSeconds * 1000,
    refetchIntervalInBackground: false,
    retry: 0,
  });
}

export function useJob(enabled = true) {
  return useQuery({
    queryKey: KEY.job,
    queryFn: () => api.get<JobResponse | null>("/api/local/printer/job"),
    enabled,
    refetchInterval: enabled ? 2000 : false,
    retry: 0,
  });
}

export function useTransfer(enabled = true) {
  return useQuery({
    queryKey: KEY.transfer,
    queryFn: () =>
      api.get<TransferResponse | null>("/api/local/printer/transfer"),
    enabled,
    refetchInterval: enabled ? 2000 : false,
    retry: 0,
  });
}

export function useFiles(path: string) {
  return useQuery({
    queryKey: KEY.files(path),
    queryFn: () =>
      api.get<FilesResponse>(
        `/api/local/printer/files?path=${encodeURIComponent(path)}`,
      ),
    retry: 0,
  });
}

export function useMesh(enabled: boolean) {
  return useQuery({
    queryKey: KEY.mesh,
    queryFn: () => api.get<MeshResponse>("/api/local/printer/mesh"),
    enabled,
    retry: 0,
    refetchOnMount: false,
    staleTime: Infinity, // never auto-refetch
  });
}

export function useCameraStatus() {
  return useQuery({
    queryKey: KEY.cameraStatus,
    queryFn: () =>
      api.get<{ configured: boolean; running: boolean }>(
        "/api/local/camera/status",
      ),
    staleTime: 5_000,
  });
}

// ---- mutations -----------------------------------------------------------

export function useJobPause() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      api.put(`/api/local/printer/job/${id}/pause`),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY.status }),
  });
}

export function useJobResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      api.put(`/api/local/printer/job/${id}/resume`),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY.status }),
  });
}

export function useJobStop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      api.delete(`/api/local/printer/job/${id}`),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY.status }),
  });
}

export function useFileDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (path: string) =>
      api.delete(
        `/api/local/printer/files?path=${encodeURIComponent(path)}`,
      ),
    onSettled: () =>
      qc.invalidateQueries({ queryKey: ["printer", "files"] }),
  });
}

export function useFilePrint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (path: string) =>
      api.post(
        `/api/local/printer/files/print?path=${encodeURIComponent(path)}`,
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY.status }),
  });
}

export function useSettingsUpdate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, string | undefined>) =>
      api.put<PublicConfig>("/api/local/settings", payload),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.publicConfig });
      qc.invalidateQueries({ queryKey: KEY.info });
      qc.invalidateQueries({ queryKey: KEY.cameraStatus });
    },
  });
}

export function useConnectionTest() {
  return useMutation({
    mutationFn: () =>
      api.post<{ ok: boolean; info: PrinterInfo }>(
        "/api/local/printer/test",
      ),
  });
}
