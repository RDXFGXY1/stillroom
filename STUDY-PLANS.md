# Modules, chapters, and study plans

Open **Modules**, then choose a subject. Its **Study plan** shows chapters, tasks, and steps. You can add a task directly; no note or file is required.

- **+ Chapter** creates a chapter folder. Choose a parent chapter to nest it.
- Select a chapter, then **+ Task** to add work inside it. **+ Step** adds smaller steps and their focus-session targets.
- In **Tasks → Edit**, choose the same **Module** and **Chapter / folder**. This moves the existing task; it does not make a copy.
- Completion, edits, and steps use the same records in both views. Completing every task inside a chapter completes its progress, including tasks in nested chapters. Completing the final timed step also completes its parent task.
- Module cards show task progress. They show chapter counts when chapters exist.
- **Files & notes** keeps the existing document, note, link, and folder tools available beside the study plan.

## Import YAML

Select a module or chapter, then choose **Import YAML**. The destination is selected for you. Browse to a `.yaml`/`.yml` file, drop it on the import area, or paste its text into the editor. Review the preview, choose how to handle existing tasks, and confirm the import.

Use the **Module with chapters** template, or download [this complete example](https://github.com/RDXFGXY1/stillroom/blob/main/examples/module-study-plan.yaml).

```yaml
goal: Revise mathematics
chapters:
  - title: Sequences
    tasks:
      - title: Learn the formulas
        priority: high
        subtasks:
          - title: Review the lesson
            sessions: 1
          - title: Practice exercises
            sessions: 2
```

Top-level `tasks:` plans still work. A chapter may contain `tasks:` and nested `chapters:`. Imported top-level tasks go into the selected destination; imported chapters are created inside it. Existing chapters with the same name and parent are reused. Task duplicates are matched by title within the same chapter, so identical task names in different chapters stay separate.

**Skip it** leaves matching tasks alone. **Update it** replaces the plan details while keeping progress for matching step titles. **Keep both** creates additional tasks. The import does not remove notes or documents.

Use at most 200 tasks, 100 chapters, eight chapter levels, and 300 KB per import. Steps accept 1–20 focus sessions. Optional due dates use `YYYY-MM-DD`.
