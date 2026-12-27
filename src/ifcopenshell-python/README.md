# ifcopenshell-python

> **This is part of HorsePower, a community build of IfcOpenShell.** It is not an official release, and parts of it are experimental. There is no wheel yet: build it from the source.
>
> Compared with v0.9.0, Python has:
>
> - a parse on several threads for files of more than 4 MB ([PR 10625](https://github.com/IfcOpenShell/IfcOpenShell/pull/10625), open);
> - faster geometry, and openings that the manifold kernel left uncut (no PR yet);
> - mesh areas, perimeter and cuts in C++, used by `util.shape` ([PR 10406](https://github.com/IfcOpenShell/IfcOpenShell/pull/10406), open);
> - types throughout `util` and `api`, and a critical path without networkx ([PR 10405](https://github.com/IfcOpenShell/IfcOpenShell/pull/10405), open);
> - schedules in hours and minutes, and fixes of the critical path (most of [PR 10293](https://github.com/IfcOpenShell/IfcOpenShell/pull/10293) and [PR 10312](https://github.com/IfcOpenShell/IfcOpenShell/pull/10312), both open).
>
> [All parts, and all that is different](https://github.com/myoualid/IfcOpenShell/tree/faster-horsepower#horsepower).

Python bindings, utility functions, and high-level API for IfcOpenShell.
