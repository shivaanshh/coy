export function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function fail(error) {
  if (typeof error?.statusCode === "number") {
    return json({ error: error.message }, error.statusCode);
  }
  console.error(error);
  return json({ error: "Something went wrong." }, 500);
}
