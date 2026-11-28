import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import {
  AssemblyJobAcceptedResponse,
  AssemblyJobRequest,
  BackgroundJobResponse,
  DossierManifestResponse,
  DossierType,
} from "@/types/regulatory";

export function useDossierManifest(submissionId?: string, dossierType: DossierType = "DMF") {
  return useQuery<DossierManifestResponse, Error>({
    queryKey: ["dossier-manifest", submissionId, dossierType],
    queryFn: () =>
      apiClient.get<DossierManifestResponse>(
        `/submissions/${submissionId}/dossiers/${dossierType}/manifest`
      ),
    enabled: Boolean(submissionId),
  });
}

export function useSubmissionJobs(submissionId?: string) {
  return useQuery<BackgroundJobResponse[], Error>({
    queryKey: ["submission-jobs", submissionId],
    queryFn: () =>
      apiClient.get<BackgroundJobResponse[]>(`/submissions/${submissionId}/jobs`),
    enabled: Boolean(submissionId),
  });
}

export function useJobStatus(jobId?: string | null, submissionId?: string) {
  const queryClient = useQueryClient();

  return useQuery<BackgroundJobResponse, Error>({
    queryKey: ["job-status", jobId],
    queryFn: async () => {
      const data = await apiClient.get<BackgroundJobResponse>(`/jobs/${jobId}`);
      if (data.status === "COMPLETED" || data.status === "FAILED") {
        if (submissionId) {
          queryClient.invalidateQueries({ queryKey: ["submission-jobs", submissionId] });
        }
      }
      return data;
    },
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "COMPLETED" || status === "FAILED") {
        return false;
      }
      return 1000;
    },
  });
}

export interface AssembleDossierVariables {
  submissionId: string;
  dossierType: DossierType;
  options: AssemblyJobRequest;
}

export function useAssembleDossier() {
  const queryClient = useQueryClient();

  return useMutation<AssemblyJobAcceptedResponse, Error, AssembleDossierVariables>({
    mutationFn: ({ submissionId, dossierType, options }) =>
      apiClient.post<AssemblyJobAcceptedResponse>(
        `/submissions/${submissionId}/dossiers/${dossierType}/assemble`,
        options
      ),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["submission-jobs", variables.submissionId],
      });
    },
  });
}
