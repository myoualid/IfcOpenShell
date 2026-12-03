// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.Cost: the functions of Cost (Cost.js) on entities it is given,
// and what the cost.* operations and the costing panels act on. The active
// model, cost schedule and cost item are the working state of the plugin
// (bonsai.plugins.session( 'cost' )). Each lookup takes the options of an
// operation, { model, schedule, item } as STEP ids, and uses the active one
// for what is left out.

import { Cost } from './Cost.js';

export class CostTool extends Cost {

	// { model, schedule, item }: the active ones.
	static state() {

		return this.bonsai.plugins.session( 'cost' );

	}

	static model( options = {} ) {

		return options.model ?? this.state().model ?? null;

	}

	static file( options ) {

		return this.bonsai.tool.Ifc.get( this.model( options ) );

	}

	static schedule( options = {} ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), options.schedule ?? this.state().schedule, 'IfcCostSchedule' );

	}

	static item( options = {} ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), options.item ?? this.state().item, 'IfcCostItem' );

	}

	// An entity of the model of these options.
	static entity( options, id, ifcClass ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), id, ifcClass );

	}

	// The first model with a live IFC file: where a new schedule goes.
	static liveModel() {

		return this.bonsai.tool.Models.list().find( ( entry ) => entry.file )?.modelId ?? null;

	}

	// Moves the active model, schedule or item.
	static activate( changes ) {

		this.bonsai.plugins.setSession( 'cost', changes );

	}

	// An edit of the model of these options: the panels read it again.
	static changed( options ) {

		this.bonsai.tool.Ifc.changed( this.model( options ) );

	}

	// What the panels draw: the details of an item, or null.
	static details( options ) {

		const item = this.item( options );
		return item ? this.itemDetails( this.file( options ), item ) : null;

	}

	// The items of the schedules of rates.
	static rates( options ) {

		const file = this.file( options );
		return file ? this.rateItems( file ) : [];

	}

	// Why a formula does not read, or null when it does.
	static formulaError( formula ) {

		try {

			this.parseFormula( formula );
			return null;

		} catch ( error ) {

			return error.message;

		}

	}

}
