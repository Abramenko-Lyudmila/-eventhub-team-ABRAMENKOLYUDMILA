import { Injectable } from "@nestjs/common";
import { OAuth2Client } from "google-auth-library";
import { OAuthNotConfigured, OAuthStateMismatch } from "../common/problem/domain-errors";
import { env } from "../config/env";
import { codeChallenge, type GoogleClaims, type OAuthFlow } from "./oauth-flow";

@Injectable()
export class GoogleService {
  private readonly client: OAuth2Client | undefined =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? new OAuth2Client({
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          redirectUri: env.GOOGLE_REDIRECT_URI,
        })
      : undefined;

  get configured(): boolean {
    return this.client !== undefined;
  }

  authUrl(flow: OAuthFlow): string {
    if (!env.GOOGLE_CLIENT_ID) throw new OAuthNotConfigured();

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      response_type: "code",
      // саме слово "openid" перетворює OAuth на OpenID Connect і дає id_token
      scope: "openid email profile",
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: codeChallenge(flow.verifier),
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return url.toString();
  }

  async finish(code: string, flow: OAuthFlow): Promise<GoogleClaims> {
    if (!this.client || !env.GOOGLE_CLIENT_ID) throw new OAuthNotConfigured();

    const { tokens } = await this.client.getToken({ code, codeVerifier: flow.verifier });
    if (!tokens.id_token) throw new OAuthStateMismatch();

    const ticket = await this.client.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID, // не пропускати: інакше підійде токен, виданий іншому сайту
    });
    const claims = ticket.getPayload();

    // nonce бібліотека не знає — перевіряємо самі
    if (!claims || claims.nonce !== flow.nonce) throw new OAuthStateMismatch();

    return { sub: claims.sub, email: claims.email, email_verified: claims.email_verified };
  }
}
