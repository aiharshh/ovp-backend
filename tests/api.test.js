import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { ApiError } from "../src/utils/ApiError.js";
import { ApiResponse } from "../src/utils/ApiResponse.js";

describe("TwiTube API Smoke & Security Tests", () => {
    // 1. Healthcheck Endpoint
    it("GET /api/v1/healthcheck returns 200 OK", async () => {
        const res = await request(app).get("/api/v1/healthcheck");

        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.status).toBe("OK");
    });

    // 2. Authentication Security Gates (Must reject unauthenticated requests with 401)
    it("GET /api/v1/users/current-user rejects unauthenticated requests with 401", async () => {
        const res = await request(app).get("/api/v1/users/current-user");

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/dashboard/stats rejects unauthenticated requests with 401", async () => {
        const res = await request(app).get("/api/v1/dashboard/stats");

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/tweets rejects unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/v1/tweets")
            .send({ content: "Unauthorized tweet" });

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/feed rejects unauthenticated requests with 401", async () => {
        const res = await request(app).get("/api/v1/feed");

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/videos/presigned-url rejects unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/v1/videos/presigned-url")
            .send({ fileName: "demo.mp4", fileType: "video/mp4" });

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/videos/confirm-upload rejects unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/v1/videos/confirm-upload")
            .send({ title: "Demo" });

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/videos/multipart/start rejects unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/v1/videos/multipart/start")
            .send({ fileName: "demo.mp4", fileType: "video/mp4" });

        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/users/google rejects missing credential with 400", async () => {
        const res = await request(app)
            .post("/api/v1/users/google")
            .send({});

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/users/forgot-password rejects invalid email with 400", async () => {
        const res = await request(app)
            .post("/api/v1/users/forgot-password")
            .send({ email: "not-an-email" });

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/users/reset-password rejects missing token with 400", async () => {
        const res = await request(app)
            .post("/api/v1/users/reset-password")
            .send({ newPassword: "password123" });

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("Rejects disallowed CORS origin with 403", async () => {
        const res = await request(app)
            .get("/api/v1/healthcheck")
            .set("Origin", "https://evil.example.com");

        expect(res.statusCode).toBe(403);
        expect(res.body.success).toBe(false);
    });

    // 3. Input Validation & Global Error Handler (Must return clean JSON 400, not HTML crash)
    it("GET /api/v1/videos/:videoId returns 400 JSON for invalid ObjectId", async () => {
        const res = await request(app).get("/api/v1/videos/not-a-valid-id");

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toBe("Invalid video id");
    });

    it("GET /api/v1/playlists/:playlistId returns 400 JSON for invalid ObjectId", async () => {
        const res = await request(app).get("/api/v1/playlists/bad-id");

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/users/login rejects NoSQL operator injection with 400", async () => {
        const res = await request(app)
            .post("/api/v1/users/login")
            .send({ email: { $ne: "" }, password: "123" });

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/nonexistent returns 404 JSON envelope", async () => {
        const res = await request(app).get("/api/v1/nonexistent");

        expect(res.statusCode).toBe(404);
        expect(res.body.statusCode).toBe(404);
        expect(res.body.success).toBe(false);
    });
});

describe("Core Utility Unit Tests", () => {
    it("ApiError constructs standardized error envelope", () => {
        const error = new ApiError(404, "Resource not found", ["missing id"]);

        expect(error).toBeInstanceOf(Error);
        expect(error.statusCode).toBe(404);
        expect(error.message).toBe("Resource not found");
        expect(error.success).toBe(false);
        expect(error.errors).toEqual(["missing id"]);
    });

    it("ApiResponse constructs standardized success envelope", () => {
        const response = new ApiResponse(201, { id: "123" }, "Created");

        expect(response.statusCode).toBe(201);
        expect(response.data).toEqual({ id: "123" });
        expect(response.message).toBe("Created");
        expect(response.success).toBe(true);
    });
});
