export const SORT_ORDERS = [
    { order: 'asc', label: 'mobile.sort_ascending' },
    { order: 'desc', label: 'mobile.sort_descending' },
];

export const LIST_SORTS = {
    assets: {
        options: [
            { sort: 'created_at', label: 'general.created_at' },
            { sort: 'asset_tag', label: 'general.asset_tag' },
            { sort: 'name', label: 'admin.hardware.form.name' },
            { sort: 'model', label: 'general.asset_model' },
            { sort: 'serial', label: 'admin.hardware.form.serial' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    users: {
        options: [
            { sort: 'first_name', label: 'general.first_name' },
            { sort: 'last_name', label: 'general.last_name' },
            { sort: 'username', label: 'general.username' },
            { sort: 'created_at', label: 'general.created_at' },
        ],
        defaultSort: 'first_name',
        defaultOrder: 'asc',
    },
    accessories: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.created_at' },
            { sort: 'category', label: 'general.category' },
            { sort: 'manufacturer', label: 'general.manufacturer' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    consumables: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.created_at' },
            { sort: 'category', label: 'general.category' },
            { sort: 'manufacturer', label: 'general.manufacturer' },
            { sort: 'qty', label: 'general.quantity' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    components: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.created_at' },
            { sort: 'category', label: 'general.category' },
            { sort: 'qty', label: 'general.quantity' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    licenses: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.created_at' },
            { sort: 'expiration_date', label: 'admin.licenses.form.expiration' },
            { sort: 'category', label: 'general.category' },
            { sort: 'manufacturer', label: 'general.manufacturer' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    userAccessories: {
        options: [
            { sort: 'accessory', label: 'general.name' },
            { sort: 'created_at', label: 'general.checkout_date' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    userConsumables: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.checkout_date' },
        ],
        defaultSort: 'created_at',
        defaultOrder: 'desc',
    },
    userLicenses: {
        options: [
            { sort: 'name', label: 'general.name' },
            { sort: 'created_at', label: 'general.checkout_date' },
        ],
        defaultSort: 'name',
        defaultOrder: 'asc',
    },
};
