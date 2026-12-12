// This file was generated with the assistance of an AI coding tool.
//
// A project of the review: a JSON file beside the data, outside git. The page
// opens it from ?project=<address>. The addresses in it are relative to it.
// What is particular to one project (the title, the task codes, the business
// assumptions) is here, not in the code.

/** A way to group the schedule: by some parts of the task code. */
export interface Grouping {
	label: string;
	/** the positions of the parts in the code (split on '.'), from 0 */
	parts: number[];
	/** true: the groups follow the order of the places (floors) */
	place?: boolean;
	/** the name of the group of the tasks with no such part */
	none?: string;
}

/** The project file. */
export interface ReviewProject {
	/** the title in the head of the review; 'Project review' when not given */
	title?: string;
	/** the name of the project, in the tab of the browser and the PDFs */
	name: string;
	/** the address of the IFC model */
	ifc: string;
	/** the address of the business plan (the JSON of the workbook), if there is one */
	businessPlan?: string;
	/** the ways the schedule can be grouped, besides the programme */
	grouping?: Grouping[];
	/** the Gantt PDF: the phases (a part of the task code) in build order, and the calendar in words */
	gantt?: { phases?: string[], calendar?: string };
	/** the cash flow: the milestone tasks it marks */
	cashflow?: {
		/** a regular expression of the ids of the milestone tasks */
		milestones?: string;
		/** the ids of the milestones not to show */
		skip?: string[];
	};
	/** the assumptions of the business tabs that are particular to the project: they replace the defaults */
	business?: Record<string, unknown>;
}

/** The project file at an address; its addresses become absolute. */
export async function fetchProject( address: string, base = document.baseURI ): Promise<ReviewProject> {

	const url = new URL( address, base );
	const response = await fetch( url, { cache: 'no-cache' } );
	if ( ! response.ok ) throw new Error( `${ address }: HTTP ${ response.status }` );
	const project = await response.json() as ReviewProject;
	const absolute = ( path: string ): string => new URL( path, url ).href;
	return { ...project, ifc: absolute( project.ifc ), ...( project.businessPlan ? { businessPlan: absolute( project.businessPlan ) } : {} ) };

}
