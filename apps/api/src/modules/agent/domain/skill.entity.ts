import { randomUUIDv7 } from 'node:crypto';

export interface SkillProps {
  id: string;
  businessId: string;
  name: string;
  instructions: string;
  createdAt: Date;
  updatedAt: Date;
}

type SkillSettings = Pick<SkillProps, 'name' | 'instructions'>;

export type NewSkill = Pick<SkillProps, 'businessId'> & SkillSettings;

// An absent field keeps the current value, so the HTTP layer can pass optional fields through.
export type SkillChanges = {
  [K in keyof SkillSettings]?: SkillSettings[K] | undefined;
};

export class Skill {
  readonly id: string;
  readonly businessId: string;
  readonly name: string;
  readonly instructions: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: SkillProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.name = props.name;
    this.instructions = props.instructions;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewSkill): Skill {
    const now = new Date();
    return new Skill({
      id: randomUUIDv7(),
      businessId: input.businessId,
      name: input.name,
      instructions: input.instructions,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(changes: SkillChanges): Skill {
    return new Skill({
      id: this.id,
      businessId: this.businessId,
      name: changes.name ?? this.name,
      instructions: changes.instructions ?? this.instructions,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
