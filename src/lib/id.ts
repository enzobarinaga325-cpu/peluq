/**
 * El número de cada turno se inventa en el teléfono antes de mandarlo. Así, si se corta internet y se vuelve a
 * mandar, la base reconoce que es el mismo: no se duplica ni se pierde.
 */
export const nuevoId = (): string => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
