// Deliberately broken syntax to trigger CI failure for Pullfrog autofix verification.
// Missing closing brace on function definition.
export function broken(a, b {
  return a + b;
}
