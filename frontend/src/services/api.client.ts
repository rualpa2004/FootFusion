import { auth } from "../config/firebase";

const API_URL = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

async function send<T>(path: string, options: RequestInit, token?: string): Promise<T> {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? {Authorization: `Bearer ${token}`} : {}),
            ...options.headers 
        }
    });

    if (!response.ok) {
        const body = await response.json().catch(() => (null));
        throw new ApiError(response.status, body?.message ?? "Request Failed");
    }
    return response.json() as Promise<T>;
}

/** Request with the token of the session, if there is one. */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
    // React Router runs the loaders of a page and of its layout at the same time, so a page loader can
    // call the API before protectedLoader has waited for Firebase to restore the session after a reload.
    await auth.authStateReady();
    return send<T>(path, options, await auth.currentUser?.getIdToken());
}

/** GET of a public endpoint: it never sends the token, so it does not depend on the session. */
export function publicRequest<T>(path: string): Promise<T> {
    return send<T>(path, {});
}
