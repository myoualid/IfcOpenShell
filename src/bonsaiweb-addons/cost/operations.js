// This file was generated with the assistance of an AI coding tool.
//
// cost.* operations. The active model, cost schedule and cost item are
// bonsai.plugins.session( 'cost' ).model, .schedule and .item (STEP ids);
// every operation works on them unless its options name others. Operations that
// change the IFC file count as an edit of the model, so a save writes it and
// the panels, which watch the models, read it again. Authoring operations carry the logic of Bonsai's core/cost.py and
// call Cost for each step. Their IFC changes are undoable: each run is an
// ifcopenshell transaction (see src/core/operations.js).

import { BonsaiError, Operation } from '@aeco-dev/bonsaiweb';

const QUANTITY_CLASSES = [
	'IfcQuantityCount', 'IfcQuantityNumber', 'IfcQuantityLength', 'IfcQuantityArea',
	'IfcQuantityVolume', 'IfcQuantityWeight', 'IfcQuantityTime',
];

// The operations of the plugin. What one acts on is options.model, .schedule
// and .item when given, else the active ones: tool.Cost.model( options ) and the
// other lookups of tool.js.
class CostOperator extends Operation {}

// Operators on one entity of the active item, named by its STEP id: a cost
// value or a quantity.
class CostPartOperator extends CostOperator {

	static partClass = '';

	// The part with this STEP id.
	part( options, id, tool ) {

		return tool.Cost.entity( options, id, this.constructor.partClass );

	}

	// Whether there is an active item and the part is one of its parts.
	hasPart( options, id, tool ) {

		return Boolean( tool.Cost.item( options ) && this.part( options, id, tool ) );

	}

}

// STATE

// Make a model, cost schedule and cost item active: options.model,
// .schedule, .item (an item of 0 clears it). With options.show, also show
// the cost sheet.
/**
 * @typedef {object} CostActivateArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostActivate extends CostOperator {

	static id = 'cost.activate';
	static label = 'Activate Cost Schedule or Item';
	static description = 'Make a model, cost schedule and cost item the active ones that the other Cost operators work on. With show, also open the cost sheet.';

	/** @param {CostActivateArgs} args */
	execute( { options }, { tool, events } ) {

		const changes = {};
		for ( const key of [ 'model', 'schedule', 'item' ] ) {

			if ( options[ key ] !== undefined ) changes[ key ] = options[ key ];

		}

		tool.Cost.activate( changes );
		if ( options.show ) events.emit( 'panelRequested', { panel: 'cost-panel' } );
		return;

	}

}

// READ

class CostSchedules extends Operation {

	static id = 'cost.schedules';
	static label = 'Cost Schedules';
	static description = 'The cost schedules of every loaded model.';
	static kind = 'query';

	execute( args, { tool } ) {

		return tool.Cost.schedules( tool.Models.list() );

	}

}

/**
 * @typedef {object} CostItemsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostItems extends CostOperator {

	static id = 'cost.items';
	static label = 'Cost Schedule Items';
	static description = 'The cost items of a cost schedule, as table rows.';
	static kind = 'query';

	/** @param {CostItemsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.schedule( options ) );

	}

	/** @param {CostItemsArgs} args */
	execute( { options }, { tool } ) {

		return tool.Cost.itemRows( tool.Cost.file( options ), tool.Cost.schedule( options ) );

	}

}

/**
 * @typedef {object} CostItemDetailsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostItemDetails extends CostOperator {

	static id = 'cost.itemDetails';
	static label = 'Cost Item Details';
	static description = 'One cost item: its attributes, quantities, values and the products it prices.';
	static kind = 'query';

	/** @param {CostItemDetailsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.item( options ) );

	}

	/** @param {CostItemDetailsArgs} args */
	execute( { options }, { tool } ) {

		return tool.Cost.itemDetails( tool.Cost.file( options ), tool.Cost.item( options ) );

	}

}

/**
 * @typedef {object} CostRateItemsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostRateItems extends CostOperator {

	static id = 'cost.rateItems';
	static label = 'Schedule of Rates Items';
	static description = 'The items of the schedules of rates that a cost item can take its rate from.';
	static kind = 'query';

	/** @param {CostRateItemsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.file( options ) );

	}

	/** @param {CostRateItemsArgs} args */
	execute( { options }, { tool } ) {

		return tool.Cost.rateItems( tool.Cost.file( options ) );

	}

}

/**
 * @typedef {object} CostProductItemsArgs
 * @property {object} [pick] A pick, as bonsai.state.get().session.active gives it.
 * @property {number} [pick.objectId]
 * @property {string} [pick.guid] IFC GlobalId
 * @property {string} [pick.modelId] the model id
 */
class CostProductItems extends Operation {

	static id = 'cost.productItems';
	static label = 'Cost Items for Selection';
	static description = 'The cost items that price a product. Without a pick it uses the active object.';
	static kind = 'query';

	/** @param {CostProductItemsArgs} args */
	execute( { pick }, { tool, state } ) {

		const target = pick ?? state.get().session.active;
		const product = tool.Ifc.byGuid( target?.modelId, target?.guid );
		const result = product ? tool.Cost.productItems( tool.Ifc.get( target.modelId ), product ) : [];
		return result;

	}

}

// Select the elements a cost item prices, with those of its nested items;
// with options.isolate, hide everything else.
/**
 * @typedef {object} CostSelectItemArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostSelectItem extends CostOperator {

	static id = 'cost.selectItem';
	static label = 'Select Cost Item Elements';
	static description = 'Select the elements a cost item prices, with those of its nested items. With options.isolate, hide everything else.';

	/** @param {CostSelectItemArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Viewer.api() && tool.Cost.item( options ) );

	}

	/** @param {CostSelectItemArgs} args */
	async execute( { options }, { tool } ) {

		const viewer = tool.Viewer.api();
		const guids = tool.Cost.itemProducts( tool.Cost.item( options ), { deep: true } );
		const ids = await tool.Viewer.objectIds( tool.Cost.model( options ), guids );
		viewer.setSelection( ids );
		if ( ids.length && options.isolate ) {

			viewer.isolateSelected();

		}

		if ( ids.length && ( options.frame || options.isolate ) ) viewer.frameSelection();
		return { ids, products: guids.length };

	}

}

// AUTHORING: COST SCHEDULES

/**
 * @typedef {object} CostAddCostScheduleArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAddCostSchedule extends CostOperator {

	static id = 'cost.addCostSchedule';
	static label = 'Add Cost Schedule';
	static description = 'Add a cost schedule to the model. Returns its id.';

	/** @param {CostAddCostScheduleArgs} args */
	poll( { options }, { tool } ) {

		const target = { ...options, model: tool.Cost.model( options ) ?? tool.Cost.liveModel() };
		return Boolean( tool.Cost.file( target ) );

	}

	/** @param {CostAddCostScheduleArgs} args */
	execute( { options }, { tool } ) {

		const target = { ...options, model: tool.Cost.model( options ) ?? tool.Cost.liveModel() };
		const { name = 'Cost schedule', predefinedType = 'COSTPLAN' } = target;
		const schedule = tool.Cost.addCostSchedule( tool.Cost.file( target ), { name, predefinedType } );
		tool.Cost.activate( { model: tool.Cost.model( target ), schedule: schedule.id(), item: 0 } );
		tool.Cost.changed( target );
		return schedule.id();

	}

}

/**
 * @typedef {object} CostEditCostScheduleArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostEditCostSchedule extends CostOperator {

	static id = 'cost.editCostSchedule';
	static label = 'Edit Cost Schedule';
	static description = 'Change attributes of a cost schedule.';

	/** @param {CostEditCostScheduleArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.schedule( options ) );

	}

	/** @param {CostEditCostScheduleArgs} args */
	execute( { options, attributes }, { tool } ) {

		tool.Cost.editCostSchedule( tool.Cost.file( options ), tool.Cost.schedule( options ), attributes );
		tool.Cost.changed( options );
		return;

	}

}

/**
 * @typedef {object} CostRemoveCostScheduleArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostRemoveCostSchedule extends CostOperator {

	static id = 'cost.removeCostSchedule';
	static label = 'Remove Cost Schedule';
	static description = 'Delete a cost schedule with its items.';

	/** @param {CostRemoveCostScheduleArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.schedule( options ) );

	}

	/** @param {CostRemoveCostScheduleArgs} args */
	execute( { options }, { tool } ) {

		const id = tool.Cost.schedule( options ).id();
		tool.Cost.removeCostSchedule( tool.Cost.file( options ), tool.Cost.schedule( options ) );
		if ( tool.Cost.state().schedule === id ) tool.Cost.activate( { schedule: 0, item: 0 } );
		tool.Cost.changed( options );
		return;

	}

}

// AUTHORING: COST ITEMS

// Where the new item goes: options.parent (an item id); else options
// .placement 'child' (under the active item) or 'sibling' (the default:
// next to the active item, under its parent); a root item of the schedule
// when there is no parent.
/**
 * @typedef {object} CostAddCostItemArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAddCostItem extends CostOperator {

	static id = 'cost.addCostItem';
	static label = 'Add Cost Item';
	static description = 'Add a cost item to a cost schedule, or under another item. Returns its id.';

	parent( options, tool ) {

		if ( options.parent ) return tool.Ifc.byId( tool.Cost.model( options ), options.parent, 'IfcCostItem' );
		const active = tool.Cost.item( options );
		if ( ! active ) return null;
		if ( options.placement === 'child' ) return active;
		const parent = active.Nests?.[ 0 ]?.RelatingObject;
		return parent?.isA( 'IfcCostItem' ) ? parent : null;

	}

	/** @param {CostAddCostItemArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( options.parent ? this.parent( options, tool ) : this.parent( options, tool ) || tool.Cost.schedule( options ) );

	}

	/** @param {CostAddCostItemArgs} args */
	execute( { options }, { tool } ) {

		const parent = this.parent( options, tool );
		const item = tool.Cost.addCostItem( tool.Cost.file( options ), { costSchedule: parent ? null : tool.Cost.schedule( options ), costItem: parent } );
		const { name = 'New item', identification = null } = options;
		const attributes = { Name: name };
		if ( identification ) attributes.Identification = identification;
		tool.Cost.editCostItem( tool.Cost.file( options ), item, attributes );
		tool.Cost.activate( { item: item.id() } );
		tool.Cost.changed( options );
		return item.id();

	}

}

/**
 * @typedef {object} CostEditCostItemArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostEditCostItem extends CostOperator {

	static id = 'cost.editCostItem';
	static label = 'Edit Cost Item';
	static description = 'Change attributes of a cost item.';

	/** @param {CostEditCostItemArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.item( options ) );

	}

	/** @param {CostEditCostItemArgs} args */
	execute( { options, attributes }, { tool } ) {

		tool.Cost.editCostItem( tool.Cost.file( options ), tool.Cost.item( options ), attributes );
		tool.Cost.changed( options );
		return;

	}

}

/**
 * @typedef {object} CostRemoveCostItemArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostRemoveCostItem extends CostOperator {

	static id = 'cost.removeCostItem';
	static label = 'Remove Cost Item';
	static description = 'Delete a cost item with its nested items.';

	/** @param {CostRemoveCostItemArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.item( options ) );

	}

	/** @param {CostRemoveCostItemArgs} args */
	execute( { options }, { tool } ) {

		const item = tool.Cost.item( options );
		const id = item.id();
		const parent = item.Nests?.[ 0 ]?.RelatingObject;
		tool.Cost.removeCostItem( tool.Cost.file( options ), item );
		if ( tool.Cost.state().item === id ) tool.Cost.activate( { item: parent?.isA( 'IfcCostItem' ) ? parent.id() : 0 } );
		tool.Cost.changed( options );
		return;

	}

}

// AUTHORING: QUANTITIES

// options.ifcClass: IfcQuantityCount (the default), Number, Length, Area,
// Volume, Weight or Time. options.value sets it at once.
/**
 * @typedef {object} CostAddQuantityArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAddQuantity extends CostOperator {

	static id = 'cost.addQuantity';
	static label = 'Add Cost Item Quantity';
	static description = 'Add a quantity to the active cost item. Returns its id.';

	/** @param {CostAddQuantityArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.item( options ) ) && QUANTITY_CLASSES.includes( options.ifcClass ?? 'IfcQuantityCount' );

	}

	/** @param {CostAddQuantityArgs} args */
	execute( { options }, { tool } ) {

		const quantity = tool.Cost.addCostItemQuantity( tool.Cost.file( options ), tool.Cost.item( options ), options.ifcClass ?? 'IfcQuantityCount' );
		if ( Number.isFinite( options.value ) ) {

			tool.Cost.editCostItemQuantity( tool.Cost.file( options ), quantity, { [ quantity.attributeName( 3 ) ]: options.value } );

		}

		tool.Cost.changed( options );
		return quantity.id();

	}

}

// `quantity` is the STEP id of one of the active item's quantities.
/**
 * @typedef {object} CostEditQuantityArgs
 * @property {number} quantity the STEP id of the quantity
 * @property {number} value the new quantity value
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostEditQuantity extends CostPartOperator {

	static id = 'cost.editQuantity';
	static label = 'Edit Cost Item Quantity';
	static description = 'Change the value of a quantity of the active cost item.';
	static partClass = 'IfcPhysicalQuantity';

	/** @param {CostEditQuantityArgs} args */
	poll( { quantity, value, options }, { tool } ) {

		return this.hasPart( options, quantity, tool ) && Number.isFinite( value );

	}

	/** @param {CostEditQuantityArgs} args */
	execute( { quantity, value, options }, { tool } ) {

		const entity = this.part( options, quantity, tool );
		tool.Cost.editCostItemQuantity( tool.Cost.file( options ), entity, { [ entity.attributeName( 3 ) ]: value } );
		tool.Cost.changed( options );
		return;

	}

}

/**
 * @typedef {object} CostRemoveQuantityArgs
 * @property {number} quantity the STEP id of the quantity
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostRemoveQuantity extends CostPartOperator {

	static id = 'cost.removeQuantity';
	static label = 'Remove Cost Item Quantity';
	static description = 'Delete a quantity of the active cost item.';
	static partClass = 'IfcPhysicalQuantity';

	/** @param {CostRemoveQuantityArgs} args */
	poll( { quantity, options }, { tool } ) {

		return this.hasPart( options, quantity, tool );

	}

	/** @param {CostRemoveQuantityArgs} args */
	execute( { quantity, options }, { tool } ) {

		tool.Cost.removeCostItemQuantity( tool.Cost.file( options ), tool.Cost.item( options ), this.part( options, quantity, tool ) );
		tool.Cost.changed( options );
		return;

	}

}

// AUTHORING: COST VALUES

// options.type: 'FIXED' (options.value, 0 by default), 'SUM' (adds up the
// nested items) or 'CATEGORY' (adds up nested values of options.category).
/**
 * @typedef {object} CostAddValueArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAddValue extends CostOperator {

	static id = 'cost.addValue';
	static label = 'Add Cost Value';
	static description = 'Add a cost value (a price or a formula) to the active cost item. Returns its id.';

	/** @param {CostAddValueArgs} args */
	poll( { options }, { tool } ) {

		const type = options.type ?? 'FIXED';
		if ( type === 'CATEGORY' && ! options.category ) return false;
		return Boolean( tool.Cost.item( options ) ) && [ 'FIXED', 'SUM', 'CATEGORY' ].includes( type );

	}

	/** @param {CostAddValueArgs} args */
	execute( { options }, { tool } ) {

		const type = options.type ?? 'FIXED';
		let attributes = { AppliedValue: Number( options.value ?? 0 ) };
		if ( type === 'SUM' ) attributes = { Category: '*' };
		else if ( type === 'CATEGORY' ) attributes = { Category: options.category };
		const value = tool.Cost.addCostValue( tool.Cost.file( options ), tool.Cost.item( options ) );
		tool.Cost.editCostValue( tool.Cost.file( options ), value, attributes );
		tool.Cost.changed( options );
		return value.id();

	}

}

// Whether a formula reads, without changing anything: resolves, or rejects
// with INVALID_ARGUMENT and the reason. The cost item dialog checks as you type.
/**
 * @typedef {object} CostCheckFormulaArgs
 * @property {string} [formula=''] a cost formula
 */
class CostCheckFormula extends Operation {

	static id = 'cost.checkFormula';
	static label = 'Check Cost Formula';
	static description = 'Check a cost formula and give its result, without changing the model.';
	static kind = 'query';

	/** @param {CostCheckFormulaArgs} args */
	execute( { formula }, { tool } ) {

		try {

			tool.Cost.parseFormula( formula );

		} catch ( error ) {

			throw new BonsaiError( 'INVALID_ARGUMENT', error.message, { cause: error } );

		}

	}

}

// `value` is the STEP id of one of the active item's cost values; the
// formula uses Bonsai's syntax, such as 120.5, SUM() or Labour()+Material()*1.2.
/**
 * @typedef {object} CostEditValueFormulaArgs
 * @property {number} value the STEP id of the cost value
 * @property {string} [formula=''] a cost formula
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostEditValueFormula extends CostPartOperator {

	static id = 'cost.editValueFormula';
	static label = 'Edit Cost Value Formula';
	static description = 'Set the formula of a cost value of the active cost item.';
	static partClass = 'IfcCostValue';

	/** @param {CostEditValueFormulaArgs} args */
	poll( { value, options }, { tool } ) {

		return this.hasPart( options, value, tool );

	}

	/** @param {CostEditValueFormulaArgs} args */
	execute( { value, formula, options }, { tool } ) {

		try {

			tool.Cost.parseFormula( formula );

		} catch ( error ) {

			throw new BonsaiError( 'INVALID_ARGUMENT', error.message, { cause: error } );

		}

		tool.Cost.editCostValueFormula( tool.Cost.file( options ), this.part( options, value, tool ), formula );
		tool.Cost.changed( options );
		return;

	}

}

/**
 * @typedef {object} CostEditValueArgs
 * @property {number} value the STEP id of the cost value
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostEditValue extends CostPartOperator {

	static id = 'cost.editValue';
	static label = 'Edit Cost Value';
	static description = 'Change attributes of a cost value of the active cost item.';
	static partClass = 'IfcCostValue';

	/** @param {CostEditValueArgs} args */
	poll( { value, options }, { tool } ) {

		return this.hasPart( options, value, tool );

	}

	/** @param {CostEditValueArgs} args */
	execute( { value, attributes, options }, { tool } ) {

		tool.Cost.editCostValue( tool.Cost.file( options ), this.part( options, value, tool ), attributes );
		tool.Cost.changed( options );
		return;

	}

}

/**
 * @typedef {object} CostRemoveValueArgs
 * @property {number} value the STEP id of the cost value
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostRemoveValue extends CostPartOperator {

	static id = 'cost.removeValue';
	static label = 'Remove Cost Value';
	static description = 'Delete a cost value of the active cost item.';
	static partClass = 'IfcCostValue';

	/** @param {CostRemoveValueArgs} args */
	poll( { value, options }, { tool } ) {

		return this.hasPart( options, value, tool );

	}

	/** @param {CostRemoveValueArgs} args */
	execute( { value, options }, { tool } ) {

		tool.Cost.removeCostValue( tool.Cost.file( options ), tool.Cost.item( options ), this.part( options, value, tool ) );
		tool.Cost.changed( options );
		return;

	}

}

// AUTHORING: RATES AND ELEMENTS

// Price the item from a rate (an item of a schedule of rates): copy its
// values and link the item to it, as Bonsai's core does.
/**
 * @typedef {object} CostAssignRateArgs
 * @property {number} rate the STEP id of the rate item
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAssignRate extends CostOperator {

	static id = 'cost.assignRate';
	static label = 'Assign Cost Rate';
	static description = 'Copy a rate from the schedule of rates into the active cost item.';

	/** @param {CostAssignRateArgs} args */
	poll( { options, rate }, { tool } ) {

		return Boolean( tool.Cost.item( options ) && tool.Cost.entity( options, rate, 'IfcCostItem' ) );

	}

	/** @param {CostAssignRateArgs} args */
	execute( { rate, options }, { tool } ) {

		const item = tool.Cost.item( options );
		const rateItem = tool.Cost.entity( options, rate, 'IfcCostItem' );
		if ( item.id() === rateItem.id() ) throw new BonsaiError( 'NOT_ALLOWED', 'An item cannot be its own rate.' );
		tool.Cost.assignCostValue( tool.Cost.file( options ), item, rateItem );
		const existing = tool.Cost.assignedRate( item );
		if ( existing ) tool.Cost.unassignControl( tool.Cost.file( options ), existing, [ item ] );
		tool.Cost.assignControl( tool.Cost.file( options ), rateItem, [ item ] );
		tool.Cost.changed( options );
		return;

	}

}

// Assign elements to the item (IfcRelAssignsToControl): options.guids, else
// the viewport selection in the item's model. The result is how many
// elements were found.
/**
 * @typedef {object} CostAssignProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostAssignProducts extends CostOperator {

	static id = 'cost.assignProducts';
	static label = 'Assign Selection to Cost Item';
	static description = 'Assign the products selected in the viewport, or options.guids, to the active cost item. Returns how many.';
	static assign = true;

	/** @param {CostAssignProductsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Cost.item( options ) );

	}

	/** @param {CostAssignProductsArgs} args */
	async execute( { options }, { tool } ) {

		const guids = options.guids ?? await tool.Viewer.selectedGuids( tool.Cost.model( options ) );
		const products = [ ...new Set( guids ) ]
			.map( ( guid ) => tool.Ifc.byGuid( tool.Cost.model( options ), guid ) )
			.filter( ( product ) => product?.isA( 'IfcProduct' ) );
		if ( products.length ) {

			if ( this.constructor.assign ) tool.Cost.assignControl( tool.Cost.file( options ), tool.Cost.item( options ), products );
			else tool.Cost.unassignControl( tool.Cost.file( options ), tool.Cost.item( options ), products );
			tool.Cost.changed( options );

		}

		return products.length;

	}

}

// The products selected in the viewport, in the active model (or
// options.model): [ { guid, name, type } ]. The cost item dialog stages them.
/**
 * @typedef {object} CostSelectedProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class CostSelectedProducts extends CostOperator {

	static id = 'cost.selectedProducts';
	static label = 'Selected Products for Cost Items';
	static description = 'The products selected in the viewport, in the active model: { guid, name, type }.';
	static kind = 'query';

	/** @param {CostSelectedProductsArgs} args */
	async execute( { options }, { tool } ) {

		const result = [];
		for ( const guid of await tool.Viewer.selectedGuids( tool.Cost.model( options ) ) ) {

			const product = tool.Ifc.byGuid( tool.Cost.model( options ), guid );
			if ( product?.isA( 'IfcProduct' ) ) result.push( { guid, name: product.Name ?? '', type: product.isA() } );

		}

		return result;

	}

}

/**
 * @typedef {object} CostUnassignProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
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

