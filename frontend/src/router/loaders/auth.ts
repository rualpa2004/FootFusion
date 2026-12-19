import { redirect } from "react-router-dom";
import { auth } from "../../config/firebase";
import { discardIncompleteAccount, getProfile, hasProfile, isProfileMissingError, logout } from "../../services/auth.service";
import { getMyLeagues } from "../../services/league.service";
import { consumeRegisteredFlash } from "../flash-messages";
import { clearGoogleSignUpPending, isGoogleSignUpPending } from "../google-sign-up";
import { getPostLoginPath, peekPendingJoinCode } from "../pending-join";

async function discardAbandonedSignUp(): Promise<void> {
    clearGoogleSignUpPending();
    await discardIncompleteAccount();
}

/** Data of the sidebar: how many leagues the user plays. It is not needed to use the app, so a failure only hides it. */
export interface ManagerSummary {
    leaguesCount: number;
}

async function findManagerSummary(): Promise<ManagerSummary | null> {
    try {
        return {leaguesCount: (await getMyLeagues()).length};
    } catch (error) {
        console.error('Failed to load the number of leagues of the user', error);
        return null;
    }
}

export async function protectedLoader() {
    await auth.authStateReady();
    const user = auth.currentUser;

    if (!user) {
        throw redirect('/login');
    }
    
    if (!user.emailVerified) {
        await logout();
        throw redirect('/login');
    }

    try {
        const profile = await getProfile();
        return {profile, summary: await findManagerSummary()};
    } catch (error) {
        console.error('Failed to load the authenticated user profile', error);
        if (isProfileMissingError(error)) {
            await discardAbandonedSignUp();
        } else {
            await logout();
        }
        throw redirect('/login');
    }
}

export async function redirectIfAuthenticatedLoader() {
    await auth.authStateReady();
    const user = auth.currentUser;

    if (!user) {
        return null;
    }
    if (!user.emailVerified) {
        await logout();
        return null;
    }

    let profileExists: boolean;
    try {
        profileExists = await hasProfile();
    } catch {
        await logout();
        return null;
    }

    if (!profileExists) {
        // The user left /completar-perfil without choosing a name.
        await discardAbandonedSignUp();
        return null;
    }
    throw redirect(getPostLoginPath());
}

export async function completeProfileLoader() {
    await auth.authStateReady();
    const user = auth.currentUser;

    if (!user) {
        clearGoogleSignUpPending();
        throw redirect('/login');
    }

    if (!isGoogleSignUpPending()) {
        let profileExists: boolean;
        try {
            profileExists = await hasProfile();
        } catch {
            await logout();
            throw redirect('/login');
        }

        if (profileExists) {
            throw redirect(getPostLoginPath());
        }
        await discardAbandonedSignUp();
        throw redirect('/login');
    }

    // The Google photo is only displayed here, it is never saved in FootFusion.
    return {email: user.email ?? '', photoUrl: user.photoURL ?? undefined};
}

export function loginLoader() {
    // pendingJoinCode: an invitation link was opened without a session (notice above the form).
    return {registeredEmail: consumeRegisteredFlash(), pendingJoinCode: peekPendingJoinCode()};
}
