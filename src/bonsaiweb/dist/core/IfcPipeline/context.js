function asString(value) {
    return typeof value === 'string' ? value : '';
}
function entityMetadata(entity) {
    return {
        id: entity.id(),
        type: entity.isA(),
        name: asString(entity.get('Name')),
        guid: asString(entity.get('GlobalId')),
    };
}
/** Build express-id metadata for all IFC products in an opened file. */
export function buildElementMetadataMap(file) {
    const map = new Map();
    for (const entity of file.byType('IfcProduct')) {
        map.set(entity.id(), entityMetadata(entity));
    }
    return map;
}
//# sourceMappingURL=context.js.map