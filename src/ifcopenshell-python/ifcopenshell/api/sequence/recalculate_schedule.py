# IfcOpenShell - IFC toolkit and geometry engine
# Copyright (C) 2021 Dion Moult <dion@thinkmoult.com>
#
# This file is part of IfcOpenShell.
#
# IfcOpenShell is free software: you can redistribute it and/or modify
# it under the terms of the GNU Lesser General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# IfcOpenShell is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU Lesser General Public License for more details.
#
# You should have received a copy of the GNU Lesser General Public License
# along with IfcOpenShell.  If not, see <http://www.gnu.org/licenses/>.

import datetime
from typing import Optional, TypedDict, Union

import ifcopenshell.api.sequence
import ifcopenshell.util.date
import ifcopenshell.util.sequence


def recalculate_schedule(file: ifcopenshell.file, work_schedule: ifcopenshell.entity_instance) -> None:
    """Calculate the critical path and floats for a work schedule

    This implements critical path analysis, using the forward pass and
    backward pass method. When run, any tasks that have no float will be
    marked as critical, and both the total and free floats will be
    populated for all task times.

    Cyclical relationships are detected and will result in a recursion
    error.

    :param work_schedule: The IfcWorkSchedule to perform the calculation on.
    :return: None

    Example:

    .. code:: python

        # See the example for ifcopenshell.api.sequence.cascade_schedule for
        # details of how to set up a basic set of tasks and calculate the
        # critical path. Typically cascade_schedule is run prior to ensure
        # that dates are correct.
    """
    usecase = Usecase()
    usecase.file = file
    return usecase.execute(work_schedule)


NodeId = Union[int, str]


class NodeData(TypedDict, total=False):
    duration: datetime.timedelta
    duration_type: str
    calendar: Optional[ifcopenshell.entity_instance]
    work_day: datetime.timedelta
    is_virtual: bool
    early_start: Optional[datetime.datetime]
    early_finish: Optional[datetime.datetime]
    late_start: Optional[datetime.datetime]
    late_finish: Optional[datetime.datetime]
    total_float: datetime.timedelta
    free_float: datetime.timedelta


class EdgeData(TypedDict):
    lag_time: datetime.timedelta
    lag_type: str
    type: str


class Usecase:
    file: ifcopenshell.file

    def execute(self, work_schedule: ifcopenshell.entity_instance) -> None:
        self.work_schedule = work_schedule
        # The method implemented is the same as shown here:
        # https://www.youtube.com/watch?v=qTErIV6OqLg
        self.start_dates: list[datetime.datetime] = []
        self.build_network_graph()

        if not self.start_dates:
            return

        is_cyclic = False
        attempts = 0
        self.pending_nodes: set[NodeId] = set(self.nodes)
        max_worst_case_attempts = pow(len(self.pending_nodes), 2)
        while self.pending_nodes:
            attempts += 1
            remaining_nodes: set[NodeId] = set()
            for pending_node in self.pending_nodes:
                if not self.forward_pass(pending_node):
                    remaining_nodes.add(pending_node)
            self.pending_nodes = remaining_nodes

            # As we parse nodes, the remaining attempts can drop dramatically, so we recalculate the upper limit
            max_remaining_attempts = pow(len(self.pending_nodes), 2)
            if max_remaining_attempts < max_worst_case_attempts:
                max_worst_case_attempts = max_remaining_attempts
                attempts = 0

            if attempts > max_worst_case_attempts:
                is_cyclic = True
                break  # We have an infinite loop due to a cyclic graph

        if is_cyclic:
            raise RecursionError("Task graph is cyclic and so critical path method cannot be performed.")

        self.pending_nodes = set(self.nodes)
        while self.pending_nodes:
            remaining_nodes = set()
            for pending_node in self.pending_nodes:
                if not self.backward_pass(pending_node):
                    remaining_nodes.add(pending_node)
            self.pending_nodes = remaining_nodes

        self.update_task_times()

    def build_network_graph(self) -> None:
        self.sequence_type_map: dict[Optional[str], str] = {
            None: "FS",
            "START_START": "SS",
            "START_FINISH": "SF",
            "FINISH_START": "FS",
            "FINISH_FINISH": "FF",
            "USERDEFINED": "FS",
            "NOTDEFINED": "FS",
        }
        # The network: the data of each node, and the data of each link by predecessor and successor.
        self.nodes: dict[NodeId, NodeData] = {}
        self.successors: dict[NodeId, dict[NodeId, EdgeData]] = {}
        self.predecessors: dict[NodeId, dict[NodeId, EdgeData]] = {}
        self.edges: list[tuple[NodeId, NodeId, EdgeData]] = []
        no_time, eight_hours = datetime.timedelta(), datetime.timedelta(hours=8)
        for virtual in ("start", "finish"):
            self.add_graph_node(
                virtual,
                {
                    "duration": no_time,
                    "duration_type": "ELAPSEDTIME",
                    "calendar": None,
                    "work_day": eight_hours,
                    "is_virtual": True,
                },
            )
        for rel in self.work_schedule.Controls:
            for related_object in rel.RelatedObjects:
                if not related_object.is_a("IfcTask"):
                    continue
                self.add_node(related_object)
        for predecessor, successor, edge in self.edges:
            self.add_graph_node(predecessor, {})
            self.add_graph_node(successor, {})
            self.successors[predecessor][successor] = edge
            self.predecessors[successor][predecessor] = edge

    def add_graph_node(self, node: NodeId, data: NodeData) -> None:
        # A node added again keeps its data and takes the new values.
        self.nodes.setdefault(node, {}).update(data)
        self.successors.setdefault(node, {})
        self.predecessors.setdefault(node, {})

    def add_node(self, task: ifcopenshell.entity_instance) -> None:
        if task.IsNestedBy:
            for rel in task.IsNestedBy:
                [self.add_node(o) for o in rel.RelatedObjects]
            return

        calendar = ifcopenshell.util.sequence.derive_calendar(task)
        work_day = ifcopenshell.util.sequence.get_work_day_duration(task, calendar)
        duration: Optional[datetime.timedelta]
        duration_type: str
        if task.TaskTime and task.TaskTime.ScheduleDuration:
            duration_type = task.TaskTime.DurationType
            duration = ifcopenshell.util.sequence.get_work_duration(
                task.TaskTime.ScheduleDuration, duration_type, work_day
            )
        else:
            duration = datetime.timedelta()
            duration_type = "ELAPSEDTIME"

        self.add_graph_node(
            task.id(),
            {"duration": duration, "duration_type": duration_type, "calendar": calendar, "work_day": work_day},
        )

        self.edges.extend(
            [
                (
                    rel.RelatingProcess.id(),
                    task.id(),
                    {
                        "lag_time": (
                            datetime.timedelta()
                            if not rel.TimeLag
                            else ifcopenshell.util.sequence.get_lag_time(rel.TimeLag, task, rel.RelatingProcess)
                        ),
                        "lag_type": rel.TimeLag.DurationType if rel.TimeLag else "WORKTIME",
                        "type": self.sequence_type_map[rel.SequenceType],
                    },
                )
                for rel in ifcopenshell.util.sequence.get_sequence_assignment(task, sequence="predecessor")
            ]
        )

        predecessor_types = [
            rel.SequenceType for rel in ifcopenshell.util.sequence.get_sequence_assignment(task, "predecessor")
        ]

        # Each task starts after the start of the project, also a task with predecessors.
        self.edges.append(
            ("start", task.id(), {"lag_time": datetime.timedelta(), "lag_type": "WORKTIME", "type": "FS"})
        )
        if not predecessor_types:
            if task.TaskTime and task.TaskTime.ScheduleStart:
                self.start_dates.append(ifcopenshell.util.date.ifc2datetime(task.TaskTime.ScheduleStart))
                self.nodes[task.id()]["early_start"] = ifcopenshell.util.date.ifc2datetime(
                    task.TaskTime.ScheduleStart
                )  # we assume this task is constrained to start on this date
        # Each task finishes before the end of the project, also a task with successors.
        self.edges.append(
            (task.id(), "finish", {"lag_time": datetime.timedelta(), "lag_type": "WORKTIME", "type": "FF"})
        )

    def update_task_times(self) -> None:
        for ifc_definition_id, data in self.nodes.items():
            if isinstance(ifc_definition_id, str):  # The start and finish of the network.
                continue
            task = self.file.by_id(ifc_definition_id)
            if not task.TaskTime:
                continue
            ifcopenshell.api.sequence.edit_task_time(
                self.file,
                task_time=task.TaskTime,
                attributes={
                    "FreeFloat": ifcopenshell.util.date.datetime2ifc(data["free_float"], "IfcDuration"),
                    "TotalFloat": ifcopenshell.util.date.datetime2ifc(data["total_float"], "IfcDuration"),
                    "IsCritical": data["total_float"] <= datetime.timedelta(),
                    "EarlyStart": ifcopenshell.util.date.datetime2ifc(data["early_start"], "IfcDateTime"),
                    "EarlyFinish": ifcopenshell.util.date.datetime2ifc(data["early_finish"], "IfcDateTime"),
                    "LateStart": ifcopenshell.util.date.datetime2ifc(data["late_start"], "IfcDateTime"),
                    "LateFinish": ifcopenshell.util.date.datetime2ifc(data["late_finish"], "IfcDateTime"),
                },
            )

    def is_work(self, node: NodeData) -> bool:
        # A task in work time. A milestone, a task in elapsed time and the start and finish of the network have no
        # work periods.
        return not node.get("is_virtual") and bool(node["duration"]) and node["duration_type"] != "ELAPSEDTIME"

    def is_raw(self, edge: EdgeData, node: NodeData, other: NodeData) -> bool:
        # True if the instants of the link are limits, not only work instants: a lag in elapsed time, or tasks in
        # different time (other work periods, or elapsed time).
        if edge["lag_type"] == "ELAPSEDTIME" and edge["lag_time"]:
            return True
        times = [(n["calendar"], n["work_day"], n["duration_type"] == "ELAPSEDTIME") for n in (node, other)]
        return times[0] != times[1]

    def snap(
        self, node: NodeData, date: datetime.datetime, date_type: str, is_forward: bool, is_strict: bool
    ) -> datetime.datetime:
        # Only a task in work time moves to a work instant. A milestone, a task in elapsed time and the start and
        # finish of the network have no work periods.
        if not self.is_work(node):
            return date
        return ifcopenshell.util.sequence.snap_date(
            date, date_type, node["calendar"], node["work_day"], is_forward, is_strict
        )

    def get_date(self, node: NodeData, date: datetime.datetime, date_type: str) -> datetime.datetime:
        # The finish of the node from its start, or the start from its finish.
        return ifcopenshell.util.sequence.get_start_or_finish_date(
            date, node["duration"], node["duration_type"], node["calendar"], date_type, node["work_day"]
        )

    def offset_link(
        self,
        date: datetime.datetime,
        edge: EdgeData,
        successor: NodeData,
        node: NodeData,
        date_type: str,
        is_forward: bool,
        is_strict: bool,
    ) -> datetime.datetime:
        # The lag is work time of the successor (WORKTIME) or continuous time (ELAPSEDTIME).
        date = ifcopenshell.util.sequence.offset_lag(
            date, edge["lag_time"], edge["lag_type"], successor["calendar"], successor["work_day"], is_forward
        )
        return self.snap(node, date, date_type, is_forward, is_strict)

    def forward_pass(self, node: NodeId) -> bool:
        data = self.nodes[node]
        if node == "start":
            data["early_start"] = min(self.start_dates)
        elif data.get("early_start") is None:  # A task without predecessors keeps its start
            starts: list[datetime.datetime] = []
            finishes: list[datetime.datetime] = []
            for predecessor, edge in self.predecessors[node].items():
                predecessor_data = self.nodes[predecessor]
                date = predecessor_data.get("early_finish" if edge["type"] in ("FS", "FF") else "early_start")
                if date is None:
                    return False
                date_type = "START" if edge["type"] in ("FS", "SS") else "FINISH"
                dates = starts if date_type == "START" else finishes
                # A finish after a finish, or after a limit in continuous time, stops after that instant.
                is_strict = edge["type"] == "FF" or self.is_raw(edge, data, predecessor_data)
                dates.append(self.offset_link(date, edge, data, data, date_type, True, is_strict))
            start, finish = max(starts, default=None), max(finishes, default=None)
            if finish and (start is None or self.get_date(data, start, "FINISH") <= finish):
                data["early_start"], data["early_finish"] = self.get_date(data, finish, "START"), finish
                return True
            data["early_start"] = start
        data["early_finish"] = self.get_date(data, data["early_start"], "FINISH")
        return True

    def get_successor_limits(
        self, node: NodeId, successor: NodeId, is_early: bool
    ) -> Optional[tuple[str, datetime.datetime]]:
        # The latest start or finish of the node that keeps the early (or late) dates of the successor.
        data, successor_data, edge = self.nodes[node], self.nodes[successor], self.successors[node][successor]
        date: Optional[datetime.datetime] = successor_data.get(
            ("early_" if is_early else "late_") + ("start" if edge["type"] in ("FS", "SS") else "finish")
        )
        if date is None:
            return None
        date_type = "FINISH" if edge["type"] in ("FS", "FF") else "START"
        # A start before a limit in continuous time starts before that instant.
        is_strict = date_type == "START" and self.is_raw(edge, data, successor_data)
        if edge["type"] in ("FF", "SF") and self.is_work(successor_data):
            # A finish at the end of a work period is the same work instant as the start of the next work period:
            # the latest of the two applies. A finish at the start of a work period stops after that instant.
            calendar, work_day = successor_data["calendar"], successor_data["work_day"]
            start = ifcopenshell.util.sequence.get_work_start(date, calendar, work_day)
            is_late = start == date and ifcopenshell.util.sequence.get_work_finish(date, calendar, work_day) != date
            date, is_strict = start, is_strict or (date_type == "FINISH" and is_late)
        elif edge["type"] in ("FF", "SF") and date_type == "FINISH":
            is_strict = self.is_raw(edge, data, successor_data)
        return date_type, self.offset_link(date, edge, successor_data, data, date_type, False, is_strict)

    def backward_pass(self, node: NodeId) -> bool:
        data = self.nodes[node]
        if node == "finish":
            data["late_start"] = data["late_finish"] = data["early_finish"]
            return True
        limits = [self.get_successor_limits(node, successor, False) for successor in self.successors[node]]
        if any(limit is None for limit in limits):
            return False
        checked: list[tuple[str, datetime.datetime]] = [limit for limit in limits if limit is not None]
        start = min((date for date_type, date in checked if date_type == "START"), default=None)
        finish = min((date for date_type, date in checked if date_type == "FINISH"), default=None)
        if start and (finish is None or self.get_date(data, start, "FINISH") < finish):
            data["late_start"], data["late_finish"] = start, self.get_date(data, start, "FINISH")
        else:
            data["late_start"], data["late_finish"] = self.get_date(data, finish, "START"), finish

        data["total_float"] = self.get_float(data, data["late_finish"])
        early_limits: list[tuple[str, datetime.datetime]] = []
        for successor in self.successors[node]:
            early_limit = self.get_successor_limits(node, successor, True)
            if early_limit is not None:
                early_limits.append(early_limit)
        data["free_float"] = min(
            self.get_float(data, date if date_type == "FINISH" else self.get_date(data, date, "FINISH"))
            for date_type, date in early_limits
        )
        return True

    def get_float(self, data: NodeData, finish: datetime.datetime) -> datetime.timedelta:
        # IfcTaskTime floats are elapsed time. Without work time between the two finishes, they are the same work
        # instant (17:00 and 09:00 the next day) and there is no float.
        early_finish = data["early_finish"]
        if data["duration_type"] != "ELAPSEDTIME" or not data["duration"]:
            calendar, work_day = data["calendar"], data["work_day"]
            if not ifcopenshell.util.sequence.get_work_time(early_finish, finish, calendar, work_day):
                return datetime.timedelta()
        return finish - early_finish
