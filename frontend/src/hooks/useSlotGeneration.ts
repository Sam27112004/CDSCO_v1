import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { SlotGenerateRequest, SlotGenerateResponse } from "@/types/regulatory";

export interface GenerateSlotParams {
  submissionId: string;
  slotId: string;
  payload: SlotGenerateRequest;
}

export function useGenerateSlotDocument() {
  const queryClient = useQueryClient();

  return useMutation<SlotGenerateResponse, Error, GenerateSlotParams>({
    mutationFn: async ({ submissionId, slotId, payload }) => {
      return apiClient.post<SlotGenerateResponse>(
        `/submissions/${submissionId}/slots/${slotId}/generate`,
        payload
      );
    },
    onSuccess: (_, variables) => {
      // Invalidate active submission to refresh slot status and attached evidence documents
      queryClient.invalidateQueries({
        queryKey: ["submission", variables.submissionId],
      });
      queryClient.invalidateQueries({
        queryKey: ["submissions"],
      });
    },
  });
}
