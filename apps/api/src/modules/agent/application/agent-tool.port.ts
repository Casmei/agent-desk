export abstract class AgentToolPort {
  /** Does nothing when the tool is already associated. */
  abstract associate(agentId: string, toolId: string): Promise<void>;
  abstract dissociate(agentId: string, toolId: string): Promise<void>;
  /** The ids of the associated tools, in the order they were associated. */
  abstract toolIdsOf(agentId: string): Promise<string[]>;
}
