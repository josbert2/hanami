import type { TaskRowData, TaskRowStatus, ThreadItem } from "../thread-types";

interface ClaudeTask {
  id: string;
  subject?: string;
  activeForm?: string;
  description?: string;
  status?: string;
}

const TASK_STATUS: Record<string, TaskRowStatus> = { completed: "done", in_progress: "running", pending: "pending" };
const UPDATABLE_FIELDS = ["subject", "activeForm", "description", "status"] as const;

// TaskCreate adds (ids "1", "2", … in creation order), TaskUpdate changes status or text, TodoWrite replaces the list.
export const buildTaskList = (items: ThreadItem[]) => {
  let tasks: ClaudeTask[] = [];
  let nextId = 1;
  for (const item of items) {
    if (item.kind !== "tool") continue;
    const input = item.input ?? {};
    if (item.name === "TodoWrite" && Array.isArray(input.todos)) {
      tasks = input.todos.map((todo, index) => ({ id: String(index + 1), subject: todo.content, activeForm: todo.activeForm, status: todo.status }));
    } else if (item.name === "TaskCreate") {
      tasks.push({ id: String(nextId++), subject: input.subject, activeForm: input.activeForm, description: typeof input.description === "string" ? input.description : undefined, status: "pending" });
    } else if (item.name === "TaskUpdate") {
      const task = tasks.find((candidate) => candidate.id === String(input.taskId));
      if (!task) continue;
      if (input.status === "deleted") {
        tasks = tasks.filter((candidate) => candidate !== task);
        continue;
      }
      for (const field of UPDATABLE_FIELDS) {
        const value = input[field];
        if (typeof value === "string" && value) task[field] = value;
      }
    }
  }
  return tasks;
};

export const taskListRows = (tasks: ClaudeTask[]): TaskRowData[] =>
  tasks.map((task, index) => ({
    key: `task-${task.id}`,
    label: task.status === "in_progress" && task.activeForm ? task.activeForm : (task.subject ?? "Tarea"),
    status: TASK_STATUS[task.status ?? ""] ?? "pending",
    step: index + 1,
    details: task.description ? [{ label: task.description }] : [],
  }));
