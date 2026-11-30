import { randomUUIDv7 } from 'node:crypto';

export interface BusinessProps {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export class Business {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: BusinessProps) {
    this.id = props.id;
    this.name = props.name;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static register({ name }: { name: string }): Business {
    const now = new Date();
    return new Business({
      id: randomUUIDv7(),
      name,
      createdAt: now,
      updatedAt: now,
    });
  }
}
