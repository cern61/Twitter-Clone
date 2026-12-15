
import { beforeEach, describe, expect, it } from 'vitest';

import {
    getConversations,
    getUnreadMessageCount,
    getConversation,
    sendMessage
} from '../../src/services/messageService.js';

import {
    lastRequest,
    login,
    mockFetch,
    mockNetworkError
} from '../helpers.js';

describe('messageService', () => {
    beforeEach(() => sessionStorage.clear());

    describe('getConversations', () => {
        it('giriş yapılmadığında istek göndermez', async () => {
            const fetchMock = mockFetch(200, []);

            await expect(getConversations())
                .rejects.toThrow('giriş yapmalısınız');

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('sohbet listesini token ile getirir', async () => {
            login('abc');
            const fetchMock = mockFetch(200, []);

            await getConversations();

            const { url, options } = lastRequest(fetchMock);

            expect(url).toBe('http://api.test/api/messages');
            expect(options.method).toBe('GET');
            expect(options.headers.Authorization).toBe('Bearer abc');
        });

        it('cevap dizi değilse hata verir', async () => {
            login();
            mockFetch(200, { items: [] });

            await expect(getConversations())
                .rejects.toThrow('beklenen formatta değil');
        });
    });

    describe('getUnreadMessageCount', () => {
        it('okunmamış mesaj sayısını getirir', async () => {
            login();
            mockFetch(200, { count: 2 });

            await expect(getUnreadMessageCount())
                .resolves.toEqual({ count: 2 });
        });
    });

    describe('getConversation', () => {
        it('mesaj geçmişini cursor ile getirir', async () => {
            login();
            const fetchMock = mockFetch(200, {
                items: [],
                nextCursor: null
            });

            await getConversation('yunus', 'abc_123');

            expect(lastRequest(fetchMock).url).toBe(
                'http://api.test/api/messages/yunus?cursor=abc_123'
            );
        });

        it('kullanıcı adı boşsa istek göndermez', async () => {
            login();
            const fetchMock = mockFetch(200, {
                items: [],
                nextCursor: null
            });

            await expect(getConversation(''))
                .rejects.toThrow();

            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe('sendMessage', () => {
        it('mesajı POST ile gönderir', async () => {
            login('abc');
            const fetchMock = mockFetch(201, {
                id: 'message-1',
                content: 'Merhaba'
            });

            await sendMessage('yunus', '  Merhaba  ');

            const { url, options } = lastRequest(fetchMock);

            expect(url).toBe('http://api.test/api/messages/yunus');
            expect(options.method).toBe('POST');
            expect(options.headers.Authorization).toBe('Bearer abc');

            expect(JSON.parse(options.body)).toEqual({
                content: 'Merhaba'
            });
        });

        it('boş mesaj gönderilmesini engeller', async () => {
            login();
            const fetchMock = mockFetch(201, {});

            await expect(sendMessage('yunus', '   '))
                .rejects.toThrow();

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('1000 karakterden uzun mesajı engeller', async () => {
            login();
            const fetchMock = mockFetch(201, {});

            await expect(sendMessage('yunus', 'a'.repeat(1001)))
                .rejects.toThrow();

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('sunucuya bağlanılamadığında hata verir', async () => {
            login();
            mockNetworkError();

            await expect(sendMessage('yunus', 'Merhaba'))
                .rejects.toThrow('bağlanılamadı');
        });
    });
});
