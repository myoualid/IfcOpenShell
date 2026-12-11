import { bonsaiError, defaultRibbon, defineOperation, findEntity } from "@aeco-dev/bonsaiweb";
import { editAttributes } from "@aeco-dev/ifcopenshell/api/attribute";
import { bootApp, sampleGroup } from "../shared/boot.js";
const markReviewed = defineOperation({
  id: "markReviewed",
  label: "Mark reviewed",
  undoable: true,
  available: (context) => context.selection.length ? true : "Select an element first",
  run: (context) => {
    const found = context.selection.flatMap((guid) => findEntity(context, guid) ?? []);
    if (!found.length) throw bonsaiError("NOT_FOUND", "Open the live file of the model first");
    for (const { file, entity } of found) editAttributes(file, entity, { Description: "Reviewed" });
    return found.length;
  }
});
await bootApp(document.body, {
  title: "Bonsai Web Rabbit",
  ribbon: {
    ...defaultRibbon,
    buttons: [
      ...defaultRibbon.buttons,
      sampleGroup,
      { id: "RG_Review", type: "RibbonGroup", name: "Review", workMode: "Federation", children: [
        { id: "RB_MarkReviewed", type: "Button", name: "Mark reviewed", icon: "task_alt", operation: markReviewed }
      ] }
    ]
  }
});
export {
  markReviewed
};
