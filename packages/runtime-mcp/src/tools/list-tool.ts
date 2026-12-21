/**
 * List Tool - Query running agents
 */

import type { AgentFilter, AgentHandle } from '@parallaxai/runtime-interface';
import type { LocalRuntime } from '@parallaxai/runtime-local';
import { type ListInput, ListInputSchema } from './schemas.js';

export const LIST_TOOL: {
  name: string;
  description: string;
  inputSchema: typeof ListInputSchema;
} = {
  name: 'list',
  description:
    'List agents with optional filtering by status, type, role, or capabilities.',
  inputSchema: ListInputSchema,
};

export async function executeList(
  runtime: LocalRuntime,
  input: ListInput
): Promise<
  { success: true; agents: AgentHandle[] } | { success: false; error: string }
> {
  try {
    const filter: AgentFilter = {};

    if (input.status) {
      filter.status = input.status;
    }

    if (input.type) {
      filter.type = input.type;
    }

    if (input.role) {
      filter.role = input.role;
    }

    if (input.capabilities) {
      filter.capabilities = input.capabilities;
    }

    const agents = await runtime.list(filter);

    return { success: true, agents };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
