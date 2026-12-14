import { handleUnauthorized } from './session.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Mesaj API adresini oluşturur.
function getMessageUrl(path = "") {
    if (!API_BASE_URL) {
        throw new Error("Backend API adresi tanımlanmamış.");
    }

    return new URL(
        `/api/messages${path}`,
        API_BASE_URL
    );
}

// JWT token kontrolü.
function getAuthHeaders(json = false) {
    const token = sessionStorage.getItem("authToken");

    if (!token) {
        throw new Error("Mesajlaşmak için giriş yapmalısınız.");
    }

    return {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(json && {
            "Content-Type": "application/json"
        })
    };
}

// Ortak API isteği.
async function sendMessageRequest(url, options = {}) {
    let response;

    try {
        response = await fetch(url, options);
    } catch {
        throw new Error("Mesaj sunucusuna bağlanılamadı.");
    }

    handleUnauthorized(response);

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const validationErrors = data?.errors
            ? Object.values(data.errors).flat().join(" ")
            : "";

        throw new Error(
            validationErrors ||
            data?.detail ||
            data?.title ||
            data?.message ||
            `Mesaj işlemi başarısız. HTTP ${response.status}`
        );
    }

    return data;
}

// 1. Sohbet listesini getir.
export async function getConversations() {
    const data = await sendMessageRequest(
        getMessageUrl(),
        {
            method: "GET",
            headers: getAuthHeaders()
        }
    );

    if (!Array.isArray(data)) {
        throw new Error("Sohbet verisi beklenen formatta değil.");
    }

    return data;
}

// 2. Okunmamış mesaj sayısını getir.
export async function getUnreadMessageCount() {
    return sendMessageRequest(
        getMessageUrl("/unread-count"),
        {
            method: "GET",
            headers: getAuthHeaders()
        }
    );
}

// 3. Kullanıcıyla olan mesaj geçmişini getir.
export async function getConversation(username, cursor = null) {
    if (!username || !username.trim()) {
        throw new Error("Kullanıcı adı belirtilmedi.");
    }

    const url = getMessageUrl(
        `/${encodeURIComponent(username.trim())}`
    );

    if (cursor) {
        url.searchParams.set("cursor", cursor);
    }

    const data = await sendMessageRequest(url, {
        method: "GET",
        headers: getAuthHeaders()
    });

    if (!Array.isArray(data?.items)) {
        throw new Error("Mesaj verisi beklenen formatta değil.");
    }

    return data;
}

// 4. Mesaj gönder.
export async function sendMessage(username, content) {
    if (!username || !username.trim()) {
        throw new Error("Alıcı kullanıcı adı belirtilmedi.");
    }

    const cleanContent = String(content || "").trim();

    if (!cleanContent || [...cleanContent].length > 1000) {
        throw new Error("Mesaj 1-1000 karakter arasında olmalıdır.");
    }

    return sendMessageRequest(
        getMessageUrl(`/${encodeURIComponent(username.trim())}`),
        {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify({
                content: cleanContent
            })
        }
    );
}
