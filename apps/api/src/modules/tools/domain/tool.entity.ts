import { randomUUIDv7 } from 'node:crypto';
import { HANDOFF_TO_HUMAN } from './built-in-tool.js';
import { ToolNameTakenError } from './tool-name-taken.error.js';

export const TOOL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export type ToolMethod = (typeof TOOL_METHODS)[number];

export interface ToolProps {
  id: string;
  businessId: string;
  name: string;
  description: string;
  /** JSON Schema of the arguments the model fills in. */
  parameters: Record<string, unknown>;
  method: ToolMethod;
  /** URI Template (RFC 6570) filled in with the arguments of the model. */
  url: string;
  credentialId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

type ToolSettings = Omit<
  ToolProps,
  'id' | 'businessId' | 'createdAt' | 'updatedAt'
>;

// An absent field keeps the current value, so the HTTP layer can pass optional fields through.
export type ToolChanges = {
  [K in keyof ToolSettings]?: ToolSettings[K] | undefined;
};

export type NewTool = Pick<ToolProps, 'businessId'> &
  Omit<ToolSettings, 'credentialId'> &
  Pick<ToolChanges, 'credentialId'>;

export class Tool {
  readonly id: string;
  readonly businessId: string;
  readonly name: string;
  readonly description: string;
  readonly parameters: Record<string, unknown>;
  readonly method: ToolMethod;
  readonly url: string;
  readonly credentialId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ToolProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.name = props.name;
    this.description = props.description;
    this.parameters = props.parameters;
    this.method = props.method;
    this.url = props.url;
    this.credentialId = props.credentialId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewTool): Tool {
    ensureNotBuiltIn(input.name);
    const now = new Date();
    return new Tool({
      ...input,
      id: randomUUIDv7(),
      credentialId: input.credentialId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(changes: ToolChanges): Tool {
    ensureNotBuiltIn(changes.name);
    return new Tool({
      id: this.id,
      businessId: this.businessId,
      name: changes.name ?? this.name,
      description: changes.description ?? this.description,
      parameters: changes.parameters ?? this.parameters,
      method: changes.method ?? this.method,
      url: changes.url ?? this.url,
      credentialId: changes.credentialId ?? this.credentialId,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}

function ensureNotBuiltIn(name: string | undefined): void {
  if (name === HANDOFF_TO_HUMAN) throw new ToolNameTakenError(name);
}
