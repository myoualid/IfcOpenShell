// This file was generated with the assistance of an AI coding tool.
//
// cost.* commands. The active model, cost schedule and cost item are
// bonsai.plugins.runtime( 'cost' ).model, .schedule and .item (STEP ids);
// every command works on them unless its options name others. Commands that
// change that state emit scheduleActivated; commands that change the IFC
// file emit scheduleChanged and count as an edit of the model, so a save
// writes it. Authoring commands carry the logic of Bonsai's core/cost.py and
// call Cost for each step. Their IFC changes are undoable: each run is an
// ifcopenshell transaction (see src/core/commands.js).

import { Command } from '../../src/core/commands.js';
import { Cost } from './Cost.js';

const OPTIONS = { name: 'options', type: 'object', optional: true, description: 'Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.' };
const ATTRIBUTES = { name: 'attributes', type: 'object', description: 'The IFC attributes to set, by name.' };

const QUANTITY_CLASSES = [
	'IfcQuantityCount', 'IfcQuantityNumber', 'IfcQuantityLength', 'IfcQuantityArea',
	'IfcQuantityVolume', 'IfcQuantityWeight', 'IfcQuantityTime',
];

// Resolves what a command acts on: options.model / .schedule / .item when
// given, else the active ones.
class CostOperator extends Command {

	constructor( bonsai, args ) {

		super( bonsai, args );
		this.options ??= {};
		this.attributes ??= {};

	}

	get state() {

		return this.bonsai.plugins.runtime( 'cost' );

	}

	get model() {

		return this.options.model ?? this.state.model ?? null;

	}

	get file() {

		return this.bonsai.ifc.get( this.model );

	}

	get schedule() {

		return this.bonsai.ifc.byId( this.model, this.options.schedule ?? this.state.schedule, 'IfcCostSchedule' );

	}

	get item() {

		return this.bonsai.ifc.byId( this.model, this.options.item ?? this.state.item, 'IfcCostItem' );

	}

	// Move the active state and tell the panels.
	activate( changes ) {

		Object.assign( this.state, changes );
		this.bonsai.emit( 'scheduleActivated', { module: 'cost', ...( changes.show ? { show: true } : {} ) } );

	}

	changed() {

		this.bonsai.models.touch( this.model );
		this.bonsai.emit( 'scheduleChanged', { module: 'cost', modelId: this.model } );

	}

}

// Operators on one entity of the active item, named by its STEP id: a cost
// value or a quantity.
class CostPartOperator extends CostOperator {

	static partClass = '';

	// The STEP id of the part is the first parameter.
	get partId() {

		return this[ this.constructor.params[ 0 ].name ];

	}

	get part() {

		return this.bonsai.ifc.byId( this.model, this.partId, this.constructor.partClass );

	}

	poll() {

		return Boolean( this.item && this.part );

	}

}

// STATE

// Make a model, cost schedule and cost item active: options.model,
// .schedule, .item (an item of 0 clears it). With options.show, also show
// the cost sheet.
class CostActivate extends CostOperator {

	static id = 'cost.activate';
	static label = 'Activate Cost Schedule or Item';
	static description = 'Make a model, cost schedule and cost item the active ones that the other Cost operators work on. With show, also open the cost sheet.';
	static params = [ OPTIONS ];

	execute() {

		const changes = {};
		for ( const key of [ 'model', 'schedule', 'item' ] ) {

			if ( this.options[ key ] !== undefined ) changes[ key ] = this.options[ key ];

		}

		this.activate( changes );
		if ( this.options.show ) this.bonsai.emit( 'scheduleActivated', { module: 'cost', show: true } );
		return { status: 'FINISHED' };

	}

}

// READ

class CostSchedules extends Command {

	static id = 'cost.schedules';
	static label = 'Cost Schedules';
	static description = 'The cost schedules of every loaded model.';
	static kind = 'query';

	execute() {

		return { status: 'FINISHED', result: Cost.schedules( this.bonsai.models.list() ) };

	}

}

class CostItems extends CostOperator {

	static id = 'cost.items';
	static label = 'Cost Schedule Items';
	static description = 'The cost items of a cost schedule, as table rows.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		return { status: 'FINISHED', result: Cost.itemRows( this.file, this.schedule ) };

	}

}

class CostItemDetails extends CostOperator {

	static id = 'cost.itemDetails';
	static label = 'Cost Item Details';
	static description = 'One cost item: its attributes, quantities, values and the products it prices.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.item );

	}

	execute() {

		return { status: 'FINISHED', result: Cost.itemDetails( this.file, this.item ) };

	}

}

class CostRateItems extends CostOperator {

	static id = 'cost.rateItems';
	static label = 'Schedule of Rates Items';
	static description = 'The items of the schedules of rates that a cost item can take its rate from.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.file );

	}

	execute() {

		return { status: 'FINISHED', result: Cost.rateItems( this.file ) };

	}

}

class CostProductItems extends Command {

	static id = 'cost.productItems';
	static label = 'Cost Items for Selection';
	static description = 'The cost items that price a product. Without a pick it uses the active object.';
	static kind = 'query';
	static params = [ { name: 'pick', type: 'object', optional: true, description: 'A pick, as bonsai.state.get().session.active gives it.', properties: { objectId: { type: 'number' }, guid: { type: 'string', description: 'IFC GlobalId' }, sourceId: { type: 'number', description: 'the model id' } } } ];

	constructor( bonsai, args ) {

		super( bonsai, args );
		if ( args.pick === undefined ) this.pick = bonsai.state.get().session.active;

	}

	execute() {

		const product = this.bonsai.ifc.byGuid( this.pick?.sourceId, this.pick?.guid );
		const result = product ? Cost.productItems( this.bonsai.ifc.get( this.pick.sourceId ), product ) : [];
		return { status: 'FINISHED', result };

	}

}

// Select the elements a cost item prices, with those of its nested items;
// with options.isolate, hide everything else.
class CostSelectItem extends CostOperator {

	static id = 'cost.selectItem';
	static label = 'Select Cost Item Elements';
	static description = 'Select the elements a cost item prices, with those of its nested items. With options.isolate, hide everything else.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.bonsai.viewer.api && this.item );

	}

	async execute() {

		const viewer = this.bonsai.viewer.api;
		const guids = Cost.itemProducts( this.item, { deep: true } );
		const ids = await this.bonsai.viewer.objectIds( this.model, guids );
		viewer.setSelection( ids );
		if ( ids.length && this.options.isolate ) {

			viewer.isolateSelected();
			this.bonsai.emit( 'visibilityChanged', { action: 'isolate', target: ids } );

		}

		if ( ids.length && ( this.options.frame || this.options.isolate ) ) viewer.frameSelection();
		return { status: 'FINISHED', result: { ids, products: guids.length } };

	}

}

// AUTHORING: COST SCHEDULES

class CostAddCostSchedule extends CostOperator {

	static id = 'cost.addCostSchedule';
	static label = 'Add Cost Schedule';
	static description = 'Add a cost schedule to the model. Returns its id.';
	static params = [ OPTIONS ];

	get model() {

		return this.options.model ?? this.state.model ?? this.bonsai.models.list().find( ( entry ) => entry.file )?.sourceId ?? null;

	}

	poll() {

		return Boolean( this.file );

	}

	execute() {

		const { name = 'Cost schedule', predefinedType = 'COSTPLAN' } = this.options;
		const schedule = Cost.addCostSchedule( this.file, { name, predefinedType } );
		this.activate( { model: this.model, schedule: schedule.id(), item: 0 } );
		this.changed();
		return { status: 'FINISHED', result: schedule.id() };

	}

}

class CostEditCostSchedule extends CostOperator {

	static id = 'cost.editCostSchedule';
	static label = 'Edit Cost Schedule';
	static description = 'Change attributes of a cost schedule.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		Cost.editCostSchedule( this.file, this.schedule, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class CostRemoveCostSchedule extends CostOperator {

	static id = 'cost.removeCostSchedule';
	static label = 'Remove Cost Schedule';
	static description = 'Delete a cost schedule with its items.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		const id = this.schedule.id();
		Cost.removeCostSchedule( this.file, this.schedule );
		if ( this.state.schedule === id ) this.activate( { schedule: 0, item: 0 } );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// AUTHORING: COST ITEMS

// Where the new item goes: options.parent (an item id); else options
// .placement 'child' (under the active item) or 'sibling' (the default:
// next to the active item, under its parent); a root item of the schedule
// when there is no parent.
class CostAddCostItem extends CostOperator {

	static id = 'cost.addCostItem';
	static label = 'Add Cost Item';
	static description = 'Add a cost item to a cost schedule, or under another item. Returns its id.';
	static params = [ OPTIONS ];

	get parent() {

		if ( this.options.parent ) return this.bonsai.ifc.byId( this.model, this.options.parent, 'IfcCostItem' );
		const active = this.item;
		if ( ! active ) return null;
		if ( this.options.placement === 'child' ) return active;
		const parent = active.Nests?.[ 0 ]?.RelatingObject;
		return parent?.isA( 'IfcCostItem' ) ? parent : null;

	}

	poll() {

		return Boolean( this.options.parent ? this.parent : this.parent || this.schedule );

	}

	execute() {

		const parent = this.parent;
		const item = Cost.addCostItem( this.file, { costSchedule: parent ? null : this.schedule, costItem: parent } );
		const { name = 'New item', identification = null } = this.options;
		const attributes = { Name: name };
		if ( identification ) attributes.Identification = identification;
		Cost.editCostItem( this.file, item, attributes );
		this.activate( { item: item.id() } );
		this.changed();
		return { status: 'FINISHED', result: item.id() };

	}

}

class CostEditCostItem extends CostOperator {

	static id = 'cost.editCostItem';
	static label = 'Edit Cost Item';
	static description = 'Change attributes of a cost item.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.item );

	}

	execute() {

		Cost.editCostItem( this.file, this.item, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class CostRemoveCostItem extends CostOperator {

	static id = 'cost.removeCostItem';
	static label = 'Remove Cost Item';
	static description = 'Delete a cost item with its nested items.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.item );

	}

	execute() {

		const item = this.item;
		const id = item.id();
		const parent = item.Nests?.[ 0 ]?.RelatingObject;
		Cost.removeCostItem( this.file, item );
		if ( this.state.item === id ) this.activate( { item: parent?.isA( 'IfcCostItem' ) ? parent.id() : 0 } );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// AUTHORING: QUANTITIES

// options.ifcClass: IfcQuantityCount (the default), Number, Length, Area,
// Volume, Weight or Time. options.value sets it at once.
class CostAddQuantity extends CostOperator {

	static id = 'cost.addQuantity';
	static label = 'Add Cost Item Quantity';
	static description = 'Add a quantity to the active cost item. Returns its id.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.item ) && QUANTITY_CLASSES.includes( this.options.ifcClass ?? 'IfcQuantityCount' );

	}

	execute() {

		const quantity = Cost.addCostItemQuantity( this.file, this.item, this.options.ifcClass ?? 'IfcQuantityCount' );
		if ( Number.isFinite( this.options.value ) ) {

			Cost.editCostItemQuantity( this.file, quantity, { [ quantity.attributeName( 3 ) ]: this.options.value } );

		}

		this.changed();
		return { status: 'FINISHED', result: quantity.id() };

	}

}

// `quantity` is the STEP id of one of the active item's quantities.
class CostEditQuantity extends CostPartOperator {

	static id = 'cost.editQuantity';
	static label = 'Edit Cost Item Quantity';
	static description = 'Change the value of a quantity of the active cost item.';
	static params = [ { name: 'quantity', type: 'number', description: 'the STEP id of the quantity' }, { name: 'value', type: 'number', description: 'the new quantity value' }, OPTIONS ];
	static partClass = 'IfcPhysicalQuantity';

	poll() {

		return super.poll() && Number.isFinite( this.value );

	}

	execute() {

		const quantity = this.part;
		Cost.editCostItemQuantity( this.file, quantity, { [ quantity.attributeName( 3 ) ]: this.value } );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class CostRemoveQuantity extends CostPartOperator {

	static id = 'cost.removeQuantity';
	static label = 'Remove Cost Item Quantity';
	static description = 'Delete a quantity of the active cost item.';
	static params = [ { name: 'quantity', type: 'number', description: 'the STEP id of the quantity' }, OPTIONS ];
	static partClass = 'IfcPhysicalQuantity';

	execute() {

		Cost.removeCostItemQuantity( this.file, this.item, this.part );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// AUTHORING: COST VALUES

// options.type: 'FIXED' (options.value, 0 by default), 'SUM' (adds up the
// nested items) or 'CATEGORY' (adds up nested values of options.category).
class CostAddValue extends CostOperator {

	static id = 'cost.addValue';
	static label = 'Add Cost Value';
	static description = 'Add a cost value (a price or a formula) to the active cost item. Returns its id.';
	static params = [ OPTIONS ];

	poll() {

		const type = this.options.type ?? 'FIXED';
		if ( type === 'CATEGORY' && ! this.options.category ) return false;
		return Boolean( this.item ) && [ 'FIXED', 'SUM', 'CATEGORY' ].includes( type );

	}

	execute() {

		const type = this.options.type ?? 'FIXED';
		let attributes = { AppliedValue: Number( this.options.value ?? 0 ) };
		if ( type === 'SUM' ) attributes = { Category: '*' };
		else if ( type === 'CATEGORY' ) attributes = { Category: this.options.category };
		const value = Cost.addCostValue( this.file, this.item );
		Cost.editCostValue( this.file, value, attributes );
		this.changed();
		return { status: 'FINISHED', result: value.id() };

	}

}

// Whether a formula reads, without changing anything: FINISHED, or
// CANCELLED with the reason. The cost item dialog checks as you type.
class CostCheckFormula extends Command {

	static id = 'cost.checkFormula';
	static label = 'Check Cost Formula';
	static description = 'Check a cost formula and give its result, without changing the model.';
	static kind = 'query';
	static params = [ { name: 'formula', type: 'string', default: '', description: 'a cost formula' } ];

	execute() {

		try {

			Cost.parseFormula( this.formula );

		} catch ( error ) {

			return { status: 'CANCELLED', message: error.message };

		}

		return { status: 'FINISHED' };

	}

}

// `value` is the STEP id of one of the active item's cost values; the
// formula uses Bonsai's syntax, such as 120.5, SUM() or Labour()+Material()*1.2.
class CostEditValueFormula extends CostPartOperator {

	static id = 'cost.editValueFormula';
	static label = 'Edit Cost Value Formula';
	static description = 'Set the formula of a cost value of the active cost item.';
	static params = [ { name: 'value', type: 'number', description: 'the STEP id of the cost value' }, { name: 'formula', type: 'string', default: '', description: 'a cost formula' }, OPTIONS ];
	static partClass = 'IfcCostValue';

	execute() {

		try {

			Cost.parseFormula( this.formula );

		} catch ( error ) {

			return { status: 'CANCELLED', message: error.message };

		}

		Cost.editCostValueFormula( this.file, this.part, this.formula );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class CostEditValue extends CostPartOperator {

	static id = 'cost.editValue';
	static label = 'Edit Cost Value';
	static description = 'Change attributes of a cost value of the active cost item.';
	static params = [ { name: 'value', type: 'number', description: 'the STEP id of the cost value' }, ATTRIBUTES, OPTIONS ];
	static partClass = 'IfcCostValue';

	execute() {

		Cost.editCostValue( this.file, this.part, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class CostRemoveValue extends CostPartOperator {

	static id = 'cost.removeValue';
	static label = 'Remove Cost Value';
	static description = 'Delete a cost value of the active cost item.';
	static params = [ { name: 'value', type: 'number', description: 'the STEP id of the cost value' }, OPTIONS ];
	static partClass = 'IfcCostValue';

	execute() {

		Cost.removeCostValue( this.file, this.item, this.part );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// AUTHORING: RATES AND ELEMENTS

// Price the item from a rate (an item of a schedule of rates): copy its
// values and link the item to it, as Bonsai's core does.
class CostAssignRate extends CostOperator {

	static id = 'cost.assignRate';
	static label = 'Assign Cost Rate';
	static description = 'Copy a rate from the schedule of rates into the active cost item.';
	static params = [ { name: 'rate', type: 'number', description: 'the STEP id of the rate item' }, OPTIONS ];

	// The rate item; `rate` is its STEP id.
	get rateItem() {

		return this.bonsai.ifc.byId( this.model, this.rate, 'IfcCostItem' );

	}

	poll() {

		return Boolean( this.item && this.rateItem );

	}

	execute() {

		const item = this.item;
		const rate = this.rateItem;
		if ( item.id() === rate.id() ) return { status: 'CANCELLED', message: 'An item cannot be its own rate.' };
		Cost.assignCostValue( this.file, item, rate );
		const existing = Cost.assignedRate( item );
		if ( existing ) Cost.unassignControl( this.file, existing, [ item ] );
		Cost.assignControl( this.file, rate, [ item ] );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// Assign elements to the item (IfcRelAssignsToControl): options.guids, else
// the viewport selection in the item's model. The result is how many
// elements were found.
class CostAssignProducts extends CostOperator {

	static id = 'cost.assignProducts';
	static label = 'Assign Selection to Cost Item';
	static description = 'Assign the products selected in the viewport, or options.guids, to the active cost item. Returns how many.';
	static params = [ OPTIONS ];
	static assign = true;

	poll() {

		return Boolean( this.item );

	}

	async execute() {

		const guids = this.options.guids ?? await this.bonsai.viewer.selectedGuids( this.model );
		const products = [ ...new Set( guids ) ]
			.map( ( guid ) => this.bonsai.ifc.byGuid( this.model, guid ) )
			.filter( ( product ) => product?.isA( 'IfcProduct' ) );
		if ( products.length ) {

			if ( this.constructor.assign ) Cost.assignControl( this.file, this.item, products );
			else Cost.unassignControl( this.file, this.item, products );
			this.changed();

		}

		return { status: 'FINISHED', result: products.length };

	}

}

// The products selected in the viewport, in the active model (or
// options.model): [ { guid, name, type } ]. The cost item dialog stages them.
class CostSelectedProducts extends CostOperator {

	static id = 'cost.selectedProducts';
	static label = 'Selected Products for Cost Items';
	static description = 'The products selected in the viewport, in the active model: { guid, name, type }.';
	static kind = 'query';
	static params = [ OPTIONS ];

	async execute() {

		const result = [];
		for ( const guid of await this.bonsai.viewer.selectedGuids( this.model ) ) {

			const product = this.bonsai.ifc.byGuid( this.model, guid );
			if ( product?.isA( 'IfcProduct' ) ) result.push( { guid, name: product.Name ?? '', type: product.isA() } );

		}

		return { status: 'FINISHED', result };

	}

}

class CostUnassignProducts extends CostAssignProducts {

	static id = 'cost.unassignProducts';
	static label = 'Unassign Selection from Cost Item';
	static description = 'Remove the products selected in the viewport, or options.guids, from the active cost item. Returns how many.';
	static assign = false;

}

export {
	CostActivate,
	CostAddCostItem,
	CostAddCostSchedule,
	CostAddQuantity,
	CostAddValue,
	CostAssignProducts,
	CostAssignRate,
	CostCheckFormula,
	CostEditCostItem,
	CostEditCostSchedule,
	CostEditQuantity,
	CostEditValue,
	CostEditValueFormula,
	CostItemDetails,
	CostItems,
	CostProductItems,
	CostRateItems,
	CostRemoveCostItem,
	CostRemoveCostSchedule,
	CostRemoveQuantity,
	CostRemoveValue,
	CostSchedules,
	CostSelectItem,
	CostSelectedProducts,
	CostUnassignProducts,
};

export default [
	CostActivate,
	CostSchedules,
	CostItems,
	CostItemDetails,
	CostRateItems,
	CostProductItems,
	CostSelectItem,
	CostSelectedProducts,
	CostCheckFormula,
	CostAddCostSchedule,
	CostEditCostSchedule,
	CostRemoveCostSchedule,
	CostAddCostItem,
	CostEditCostItem,
	CostRemoveCostItem,
	CostAddQuantity,
	CostEditQuantity,
	CostRemoveQuantity,
	CostAddValue,
	CostEditValue,
	CostEditValueFormula,
	CostRemoveValue,
	CostAssignRate,
	CostAssignProducts,
	CostUnassignProducts,
];

