import { useQuery } from "@tanstack/react-query";
import { agentLibraryQuery, commentsQuery, mentorQuery, suggestionsQuery } from "../agents-queries";

export const useDocData = () => {
  const library = useQuery(agentLibraryQuery);
  const agents = library.data ?? [];
  const suggestions = useQuery(suggestionsQuery).data ?? [];
  const comments = useQuery(commentsQuery).data ?? [];
  const mentor = useQuery(mentorQuery).data ?? null;
  return {
    isLoaded: library.isSuccess,
    agents,
    suggestions,
    comments,
    mentor,
    agentById: (id: string | undefined) => agents.find((agent) => agent.id === id),
  };
};
