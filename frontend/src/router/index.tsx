import { createBrowserRouter, redirect } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { AuthLayout } from "../components/layout/AuthLayout";
import { LoadingScreen } from "../components/LoadingScreen";
import { AppErrorPage, RouteErrorPage } from "../components/RouteErrorPage";
import { CompleteProfilePage } from "../pages/CompleteProfilePage";
import { CreateLeaguePage } from "../pages/CreateLeaguePage";
import { HomePage } from "../pages/HomePage";
import { LandingPage } from "../pages/LandingPage";
import { LeagueDetailPage } from "../pages/LeagueDetailPage";
import { LeaguesPage } from "../pages/LeaguesPage";
import { LoginPage } from "../pages/LoginPage";
import { NextMatchdayPage } from "../pages/NextMatchdayPage";
import { ProfilePage } from "../pages/ProfilePage";
import { RegisterPage } from "../pages/RegisterPage";
import { TeamPage } from "../pages/TeamPage";
import { completeProfileAction, googleSignInAction, loginAction, logoutAction, registerAction } from "./actions/auth";
import {
    completeProfileLoader,
    loginLoader,
    protectedLoader,
    redirectIfAuthenticatedLoader
} from "./loaders/auth";
import { createLeagueAction, joinLeagueAction, renameLeagueAction } from "./actions/league";
import { homeLoader } from "./loaders/home";
import { createLeagueLoader, joinLinkLoader, leagueDetailLoader, leaguesLoader } from "./loaders/league";
import { profileAction } from "./actions/profile";
import { profileLoader } from "./loaders/profile";
import { landingLoader, nextMatchdayLoader } from "./loaders/public";
import { PROTECTED_ROUTE_ID } from "./route-ids";
import { saveLineupAction } from "./actions/team";
import { lineupShortcutLoader, teamLoader } from "./loaders/team";

export const router = createBrowserRouter([
    {
        // Pathless root route: shows LoadingScreen while the first loaders run and
        // RouteErrorPage for any error thrown by a loader, action or component below.
        HydrateFallback: LoadingScreen,
        ErrorBoundary: RouteErrorPage,
        children: [
            // Public pages: the same with or without a session
            {path: '/', element: <LandingPage/>, loader: landingLoader},
            {path: 'proxima-jornada', element: <NextMatchdayPage/>, loader: nextMatchdayLoader},
            {
                element: <AuthLayout/>,
                children: [
                    {
                        // Pathless route without element: only adds the "already logged in" check to its children.
                        loader: redirectIfAuthenticatedLoader,
                        children: [
                            {path: 'login', element: <LoginPage/>, loader: loginLoader, action: loginAction},
                            {path: 'register', element: <RegisterPage/>, action: registerAction}
                        ]
                    },
                    {
                        path: 'completar-perfil',
                        element: <CompleteProfilePage/>,
                        loader: completeProfileLoader,
                        action: completeProfileAction
                    }
                ]
            },
            // Action-only routes, submitted through fetchers. They have no page, so visiting them redirects.
            {path: 'auth/google', action: googleSignInAction, loader: () => redirect('/login')},
            {path: 'logout', action: logoutAction, loader: () => redirect('/home')},
            // Invitation link: outside the protected layout so the code is saved before the session check.
            {path: 'leagues/join/:code', loader: joinLinkLoader},
            {
                id: PROTECTED_ROUTE_ID,
                element: <AppLayout/>,
                loader: protectedLoader,
                // The live points refresh the page (same URL, no form): the profile and the menu do not change with them
                shouldRevalidate: ({currentUrl, nextUrl, formMethod, defaultShouldRevalidate}) =>
                    formMethod !== undefined || currentUrl.href !== nextUrl.href ? defaultShouldRevalidate : false,
                children: [
                    {
                        // Pathless route without element: errors of the pages are shown inside the layout (with the
                        // menu). The root ErrorBoundary stays for the public pages and the failures of the layout itself.
                        ErrorBoundary: AppErrorPage,
                        children: [
                            {path: 'home', element: <HomePage/>, loader: homeLoader},
                            {path: 'leagues', element: <LeaguesPage/>, loader: leaguesLoader, action: joinLeagueAction},
                            {path: 'leagues/new', element: <CreateLeaguePage/>, loader: createLeagueLoader, action: createLeagueAction},
                            {path: 'leagues/:leagueId', element: <LeagueDetailPage/>, loader: leagueDetailLoader, action: renameLeagueAction},
                            // The user's own team, where the lineup is edited, and the team of any other member (read-only)
                            {path: 'leagues/:leagueId/team', element: <TeamPage/>, loader: teamLoader, action: saveLineupAction},
                            {path: 'leagues/:leagueId/teams/:teamId', element: <TeamPage/>, loader: teamLoader},
                            // Menu shortcut without page: redirects to the lineup of the last league opened
                            {path: 'lineup', loader: lineupShortcutLoader},
                            {path: 'profile', element: <ProfilePage/>, loader: profileLoader, action: profileAction}
                        ]
                    }
                ]
            }
        ]
    }
]);
