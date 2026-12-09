# Workflow — when the document state goes bad

Symptoms, in the order they were observed:

- iteration yields fewer objects than `len(doc.Objects)`;
- `Count` keeps rising after deletes instead of falling;
- a layer looks empty but `Find(guid)` returns an object on it;
- `-_SelName "pattern*"` selects nothing while `Find` finds a match;
- `Redraw()` changes nothing.

Cause: the object table drifts from the enumerator after deletes in a session. *(rh-0013)*

## Stop, then do these in order

1. **Do not re-add anything.** Absence from iteration is not absence from the document. Re-adding
   on that evidence is exactly how four coincident solids appeared.
2. **Confirm with `Find(guid)`** if you have the id, or `doc.Objects.Find` after an add that
   returned a guid:

   ```python
   g = doc.Objects.AddBrep(brep, attrs)
   got = doc.Objects.Find(g)
   assert got is not None and got.Attributes.Name == expected_name
   ```

   A valid guid plus a successful `Find` means the object exists, whatever iteration says.
3. **Stop mutating.** Every further add or delete makes the discrepancy larger and the diagnosis
   harder.
4. **Ask the user to save and reopen the document.** This reconciles the table. There is no
   in-session repair; nothing tried here worked.
5. **Then re-measure** before continuing. Re-run the counts and the extent check from scratch.

## If duplicates were already created

They are coincident, so visually harmless and topologically untidy. Do not boolean them away while
the table is broken. Clean up after the reopen, in one pass, using a filter specific enough to hit
only the duplicates:

```python
# after reopen: delete by name and coordinate range, then verify the count moved
victims = [o.Id for o in doc.Objects
           if o.Attributes.Name.startswith("mortel")
           and o.Geometry.GetBoundingBox(True).Min.X / mm < 5000.0]
```

## Prevention — cheaper than recovery

- **Do not delete mid-session.** Build the replacement first and delete afterwards, or offset the
  new assembly in space and let the user delete the old one.
- **Use `Transform(..., deleteOriginal=True)` to move.** `False` copies, silently. *(rh-0014)*

- **Assert the object count after every bulk operation.** A move must leave it unchanged; a copy
  must increase it by exactly the number transformed.
- **If counts disagree at any point, treat everything measured afterwards as suspect** and say so in
  the report.

## What to tell the user

Name the discrepancy with both numbers, say what it does and does not affect, and state the one
action needed (save and reopen). Do not characterise it as fixed, and do not quietly proceed.
