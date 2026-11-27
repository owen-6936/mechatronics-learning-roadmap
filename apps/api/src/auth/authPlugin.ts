import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyJwt from "@fastify/jwt";
import { z } from "zod";
import type { AppEnv } from "../config/env.js";
import { verifyPassword } from "./password.js";

export const SESSION_COOKIE_NAME = "mechatronics_session";

const LoginBodySchema = z.object({
  password: z.string().min(1),
});

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: "solo_profile" };
    user: { sub: "solo_profile" };
  }
}

export async function registerAuthPlugin(
  app: FastifyInstance,
  env: AppEnv
): Promise<void> {
  await app.register(fastifyCookie);
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    cookie: {
      cookieName: SESSION_COOKIE_NAME,
      signed: false,
    },
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = LoginBodySchema.parse(request.body);

    const isValid = env.APP_PASSWORD_HASH
      ? verifyPassword(body.password, env.APP_PASSWORD_HASH)
      : env.NODE_ENV !== "production" && body.password === env.APP_PASSWORD;

    if (!isValid) {
      return reply.code(401).send({ error: "Invalid credentials" });
    }

    const token = await reply.jwtSign(
      { sub: "solo_profile" },
      { expiresIn: "30d" }
    );

    const cookieSecure =
      env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none";

    reply.setCookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: env.COOKIE_SAME_SITE,
      secure: cookieSecure,
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return reply.send({ authenticated: true, userId: "solo_profile" });
  });

  app.post("/api/auth/logout", async (_request, reply) => {
    const cookieSecure =
      env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none";
    reply.clearCookie(SESSION_COOKIE_NAME, {
      path: "/",
      sameSite: env.COOKIE_SAME_SITE,
      secure: cookieSecure,
    });
    return reply.send({ authenticated: false });
  });

  app.get(
    "/api/auth/me",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      return reply.send({
        authenticated: true,
        userId: request.user.sub,
      });
    }
  );
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ error: "Authentication required" });
  }
}
