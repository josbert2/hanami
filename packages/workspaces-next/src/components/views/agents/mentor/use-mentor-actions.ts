import { useMutation } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { queryClient } from "@/query-client";
import { agentsRequest } from "../agents-api";
import { MENTOR_KEY, receiveMentor } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { MentorConfigChanges, MentorDryRun, MentorState } from "../agents-types";
import { isMentorState } from "../utils/is-mentor-state";

export const useMentorActions = () => {
  const configure = useMutation({
    mutationFn: (changes: MentorConfigChanges) =>
      agentsRequest<MentorState>("/mentor", { method: "PATCH", body: changes }),
    onMutate: (changes) => {
      const previous = queryClient.getQueryData<MentorState>(MENTOR_KEY);
      if (previous)
        queryClient.setQueryData<MentorState>(MENTOR_KEY, {
          ...previous,
          config: { ...previous.config, ...changes },
        });
      return previous;
    },
    onSuccess: (mentor) => {
      if (isMentorState(mentor)) queryClient.setQueryData(MENTOR_KEY, mentor);
    },
    onError: (_error, _changes, previous) => queryClient.setQueryData(MENTOR_KEY, previous),
  });
  const run = useMutation({
    mutationFn: () => agentsRequest<MentorState>("/mentor/run", { method: "POST", body: {} }),
    onSuccess: (mentor) => {
      if (isMentorState(mentor)) receiveMentor(mentor);
    },
    onError: (error) =>
      notify({ kind: "error", title: "El Mentor no corrió", body: error.message }),
  });
  const dryRun = useMutation({
    mutationFn: () =>
      agentsRequest<MentorDryRun>("/mentor/run", { method: "POST", body: { dryRun: true } }),
    onSuccess: (result) => useAgentsStore.setState({ dryRun: result }),
    onError: (error) =>
      notify({ kind: "error", title: "No se pudo juntar el material", body: error.message }),
  });
  return {
    configure: (changes: MentorConfigChanges) =>
      configure.mutateAsync(changes).catch(() => undefined),
    run: () => run.mutate(),
    dryRun: () => dryRun.mutate(),
    isDryRunning: dryRun.isPending,
  };
};
