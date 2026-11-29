import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/api.js";

const originalFetch = globalThis.fetch;

function mockFetch(impl, t) {
  globalThis.fetch = impl;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
}

test("1. GET thanh cong tra ve du lieu JSON", async (t) => {
  let calledUrl;
  let calledOptions;
  mockFetch(async (url, options) => {
    calledUrl = url;
    calledOptions = options;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify([{ class_id: "WEB-01", remaining: 1 }]),
    };
  }, t);

  const data = await api("/sections");
  assert.equal(calledUrl, "http://127.0.0.1:8000/sections");
  assert.equal(calledOptions.method, "GET");
  assert.deepEqual(data, [{ class_id: "WEB-01", remaining: 1 }]);
});

test("2. AbortError duoc giu nguyen khi request bi huy", async (t) => {
  mockFetch(async () => {
    const err = new Error("The operation was aborted");
    err.name = "AbortError";
    throw err;
  }, t);

  await assert.rejects(
    () => api("/sections"),
    (err) => err.name === "AbortError"
  );
});

test("3. Loi mang/CORS nem thong bao ro rang", async (t) => {
  mockFetch(async () => {
    throw new TypeError("Failed to fetch");
  }, t);

  await assert.rejects(
    () => api("/sections"),
    /Không nhận được phản hồi API/
  );
});

test("4. DELETE thanh cong status 204 tra ve null", async (t) => {
  mockFetch(async () => ({
    ok: true,
    status: 204,
    text: async () => "",
  }), t);

  const result = await api("/enrollments/22000004/WEB-01", {
    method: "DELETE",
  });
  assert.equal(result, null);
});

test("5. Phan hoi khong phai JSON nem loi ro rang", async (t) => {
  mockFetch(async () => ({
    ok: false,
    status: 502,
    text: async () => "<html>502 Bad Gateway</html>",
  }), t);

  await assert.rejects(
    () => api("/sections"),
    { message: "HTTP 502: phản hồi không phải JSON." }
  );
});

test("6. HTTP loi voi detail dang chuoi", async (t) => {
  mockFetch(async () => ({
    ok: false,
    status: 409,
    text: async () => JSON.stringify({ detail: "Lop hoc phan da het cho" }),
  }), t);

  await assert.rejects(
    () => api("/enrollments", {
      method: "POST",
      body: { student_id: "22000004", class_section_id: "DM-01" },
    }),
    (err) =>
      err.message === "HTTP 409: Lop hoc phan da het cho" &&
      err.status === 409
  );
});

test("7. HTTP loi 422 voi detail la danh sach item.msg", async (t) => {
  mockFetch(async () => ({
    ok: false,
    status: 422,
    text: async () =>
      JSON.stringify({
        detail: [{ msg: "Field required" }, { msg: "Invalid student_id" }],
      }),
  }), t);

  await assert.rejects(
    () => api("/enrollments", { method: "POST", body: {} }),
    (err) =>
      err.message === "HTTP 422: Field required; Invalid student_id" &&
      err.status === 422
  );
});

test("8. POST kem body duoc JSON.stringify va co Content-Type", async (t) => {
  let capturedOptions;
  const payload = { student_id: "22000004", class_section_id: "WEB-01" };

  mockFetch(async (_url, options) => {
    capturedOptions = options;
    return {
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ message: "Dang ky thanh cong" }),
    };
  }, t);

  const result = await api("/enrollments", { method: "POST", body: payload });
  assert.equal(capturedOptions.method, "POST");
  assert.equal(capturedOptions.headers["Content-Type"], "application/json");
  assert.equal(capturedOptions.body, JSON.stringify(payload));
  assert.deepEqual(result, { message: "Dang ky thanh cong" });
});
