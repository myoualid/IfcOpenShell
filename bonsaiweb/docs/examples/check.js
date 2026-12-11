function check(condition, message) {
  if (!condition) throw new Error(`check failed: ${message}`);
}
export {
  check
};
