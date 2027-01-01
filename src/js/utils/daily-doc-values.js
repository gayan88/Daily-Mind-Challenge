// Used by daily-doc.js; no imports, so Node can test it (tools/puzzle-first-test.mjs).

/** A value as the REST address sends it ({ integerValue: "5" }) -> the plain value the SDK gives. */
export function plainValue(value) {
    const [type, v] = Object.entries(value)[0];
    if (type === 'integerValue' || type === 'doubleValue') return Number(v);
    if (type === 'arrayValue') return (v.values ?? []).map(plainValue);
    if (type === 'mapValue') return plainFields(v.fields);
    return type === 'nullValue' ? null : v;
}

export const plainFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, plainValue(value)]));
