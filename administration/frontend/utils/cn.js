/** Minimal class-name joiner used by the builder primitives. */
function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default cn