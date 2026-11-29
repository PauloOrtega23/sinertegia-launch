export function buildRequestUpdate(
  estado: string,
  asignadoAId: string,
  isAdmin: boolean,
) {
  return isAdmin
    ? { estado, asignadoAId: asignadoAId || null }
    : { estado };
}
