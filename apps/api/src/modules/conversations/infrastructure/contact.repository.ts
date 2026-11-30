import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ContactPort } from '../application/contact.port.js';
import { Contact } from '../domain/contact.entity.js';
import { contacts } from './conversations.schema.js';

type ContactRow = typeof contacts.$inferSelect;

@Injectable()
export class ContactRepository implements ContactPort {
  constructor(private readonly database: DatabaseClient) {}

  async findById(businessId: string, id: string): Promise<Contact | null> {
    const [row] = await this.database.db
      .select()
      .from(contacts)
      .where(and(eq(contacts.businessId, businessId), eq(contacts.id, id)));
    return row ? toEntity(row) : null;
  }

  async findByAddress(
    businessId: string,
    channelConnectionId: string,
    address: string,
  ): Promise<Contact | null> {
    const [row] = await this.database.db
      .select()
      .from(contacts)
      .where(
        and(
          eq(contacts.businessId, businessId),
          eq(contacts.channelConnectionId, channelConnectionId),
          eq(contacts.address, address),
        ),
      );
    return row ? toEntity(row) : null;
  }

  async addIfAbsent(contact: Contact): Promise<Contact> {
    const [inserted] = await this.database.db
      .insert(contacts)
      .values(toRow(contact))
      .onConflictDoNothing({
        target: [contacts.channelConnectionId, contacts.address],
      })
      .returning();
    if (inserted) return toEntity(inserted);

    // The insert only skips when the row exists, so the lookup always finds it.
    return (await this.findByAddress(
      contact.businessId,
      contact.channelConnectionId,
      contact.address,
    )) as Contact;
  }
}

function toRow(contact: Contact): ContactRow {
  return {
    id: contact.id,
    businessId: contact.businessId,
    channelConnectionId: contact.channelConnectionId,
    address: contact.address,
    channelDetails: contact.channelDetails,
    createdAt: contact.createdAt,
    updatedAt: contact.updatedAt,
  };
}

function toEntity(row: ContactRow): Contact {
  return new Contact(row);
}
