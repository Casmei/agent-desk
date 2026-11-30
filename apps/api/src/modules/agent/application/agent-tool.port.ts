export abstract class AgentToolPort {
  /** Does nothing when the tool is already associated. */
  abstract associate(
    businessId: string,
    agentId: string,
    toolId: string,
  ): Promise<void>;
  abstract dissociate(
    businessId: string,
    agentId: string,
    toolId: string,
  ): Promise<void>;
  /** The ids of the associated tools, in the order they were associated. */
  abstract toolIdsOf(businessId: string, agentId: string): Promise<string[]>;
}
