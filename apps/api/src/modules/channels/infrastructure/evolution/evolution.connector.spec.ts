import { describe, expect, it } from 'vitest';
import { EvolutionConnector } from './evolution.connector.js';
import {
  call,
  connectionUpdate,
  contactAudio,
  contactImage,
  contactReply,
  contactText,
  groupMessage,
  newsletterMessage,
  ownMessage,
  phoneAddressedContactText,
  phoneOnlyContactText,
  statusMessage,
} from './evolution-webhook.fixtures.js';

describe('EvolutionConnector', () => {
  const connector = new EvolutionConnector();

  it('normalizes a text message from the contact', () => {
    expect(connector.normalizeInbound(contactText)).toEqual({
      kind: 'contact_message',
      externalId: 'TESTMSG00000001',
      contactAddress: '100000000000001@lid',
      contactAlternativeAddress: '5511900000001@s.whatsapp.net',
      contactDetails: {
        channel: 'whatsapp',
        profileName: 'Contato Teste',
        phone: '+5511900000001',
      },
      content: { type: 'text', text: 'Oi, vocês têm esse produto?' },
      sentAt: new Date(1795800000 * 1000),
    });
  });

  it('uses the phone address as the main address when there is no LID', () => {
    expect(connector.normalizeInbound(phoneOnlyContactText)).toMatchObject({
      contactAddress: '5511900000001@s.whatsapp.net',
      contactAlternativeAddress: undefined,
      contactDetails: { phone: '+5511900000001' },
    });
  });

  it('uses the LID as the main address when it arrives as the alternative', () => {
    expect(connector.normalizeInbound(phoneAddressedContactText)).toMatchObject(
      {
        contactAddress: '100000000000001@lid',
        contactAlternativeAddress: '5511900000001@s.whatsapp.net',
        contactDetails: { phone: '+5511900000001' },
      },
    );
  });

  it('leaves the phone out when only the LID is known', () => {
    expect(connector.normalizeInbound(contactAudio)).toMatchObject({
      contactAddress: '100000000000001@lid',
      contactDetails: { channel: 'whatsapp', profileName: 'Contato Teste' },
    });
    expect(connector.normalizeInbound(contactAudio)).not.toHaveProperty(
      'contactDetails.phone',
    );
  });

  it('normalizes an audio message from the contact', () => {
    expect(connector.normalizeInbound(contactAudio)).toMatchObject({
      kind: 'contact_message',
      externalId: 'TESTMSG00000002',
      content: { type: 'audio' },
    });
  });

  it('normalizes a message sent by the business number', () => {
    expect(connector.normalizeInbound(ownMessage)).toEqual({
      kind: 'own_message',
      externalId: 'TESTMSG00000003',
      contactAddress: '100000000000001@lid',
      contactAlternativeAddress: '5511900000001@s.whatsapp.net',
      contactDetails: { channel: 'whatsapp', phone: '+5511900000001' },
      content: { type: 'text', text: 'Já te respondo!' },
      sentAt: new Date(1795800000 * 1000),
    });
  });

  it('tells which earlier message the contact replied to', () => {
    expect(connector.normalizeInbound(contactReply)).toMatchObject({
      kind: 'contact_message',
      content: { type: 'text', text: 'Gostei desse aqui' },
      inReplyToExternalId: '3EB0AGENTPHOTO01',
    });
  });

  it('recognizes a group message', () => {
    expect(connector.normalizeInbound(groupMessage)).toEqual({ kind: 'group' });
  });

  it('recognizes a status message', () => {
    expect(connector.normalizeInbound(statusMessage)).toEqual({
      kind: 'status',
    });
  });

  it('recognizes a call', () => {
    expect(connector.normalizeInbound(call)).toEqual({ kind: 'call' });
  });

  it('marks a WhatsApp channel message as unsupported', () => {
    expect(connector.normalizeInbound(newsletterMessage)).toEqual({
      kind: 'unsupported',
      reason: 'newsletter',
    });
  });

  it('marks an image from the contact as unsupported content', () => {
    expect(connector.normalizeInbound(contactImage)).toEqual({
      kind: 'unsupported',
      reason: 'unsupported_content',
    });
  });

  it('marks other provider events as unsupported', () => {
    expect(connector.normalizeInbound(connectionUpdate)).toEqual({
      kind: 'unsupported',
      reason: 'unsupported_event',
    });
  });

  it('accepts the event name in upper case', () => {
    const payload = { ...contactText, event: 'MESSAGES_UPSERT' };

    expect(connector.normalizeInbound(payload)).toMatchObject({
      kind: 'contact_message',
    });
  });
});
