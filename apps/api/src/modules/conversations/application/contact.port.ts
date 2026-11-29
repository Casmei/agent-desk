import type { Contact } from '../domain/contact.entity.js';

export abstract class ContactPort {
  abstract findById(id: string): Promise<Contact | null>;
  abstract findByAddress(
    channelConnectionId: string,
    address: string,
  ): Promise<Contact | null>;
  /** Returns the contact already stored for the same address, if there is one. */
  abstract addIfAbsent(contact: Contact): Promise<Contact>;
}
