import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach as finish, describe, expect, it, vi } from "vitest";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { requestWorkspaceChange, useUnsavedNavigationGuard } from "@/hooks/useUnsavedNavigationGuard";
import { compactDecimalDisplay } from "@/lib/decimal";

finish(cleanup);
describe("Accounts payable interaction refinements", () => {
  it("links panels and supports roving focus, wrap, Home, End and activation", () => {
    function Tabs() {
      const [value,set] = React.useState("fields");
      return <><SegmentedTabs id="test" label="Review" value={value} onChange={set} items={[{value:"fields",label:"Fields"},{value:"audit",label:"Activity"}]} />
        {["fields","audit"].map(id=><div key={id} id={`test-panel-${id}`} role="tabpanel" aria-labelledby={`test-tab-${id}`} hidden={value!==id}>{id}</div>)}</>;
    }
    render(<Tabs />);
    const fields=screen.getByRole("tab",{name:"Fields"}),audit=screen.getByRole("tab",{name:"Activity"});
    expect(fields).toHaveAttribute("tabindex","0");
    fireEvent.keyDown(fields,{key:"ArrowRight"});
    expect(audit).toHaveFocus(); expect(audit).toHaveAttribute("aria-selected","true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby",audit.id);
    expect(document.getElementById(audit.getAttribute("aria-controls")!)).toBeInTheDocument();
    fireEvent.keyDown(audit,{key:"ArrowRight"});expect(fields).toHaveFocus();
    fireEvent.keyDown(fields,{key:"End"});expect(audit).toHaveFocus();
    fireEvent.keyDown(audit,{key:"Home"});expect(fields).toHaveFocus();
    fireEvent.keyDown(fields,{key:"ArrowLeft"});expect(audit).toHaveFocus();
    fireEvent.click(fields);expect(fields).toHaveAttribute("aria-selected","true");
  });
  it("protects a dirty invoice before a workspace change, including cancel and one confirmation", () => {
    const action=vi.fn();
    function Guard() {
      const guard=useUnsavedNavigationGuard(true);
      return <><input aria-label="Draft" defaultValue="Unsaved correction"/><button onClick={()=>requestWorkspaceChange(action)}>Demo</button>
        {guard.dialogOpen&&<div role="dialog"><button onClick={guard.cancelLeave}>Keep editing</button><button onClick={guard.confirmLeave}>Discard</button></div>}</>;
    }
    render(<MemoryRouter><Guard/></MemoryRouter>);
    fireEvent.click(screen.getByText("Demo"));expect(action).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Keep editing"));expect(screen.getByLabelText("Draft")).toHaveValue("Unsaved correction");
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Demo"));fireEvent.click(screen.getByText("Discard"));expect(action).toHaveBeenCalledTimes(1);
  });
  it("does not prompt for a clean workspace and never rounds decimal display values", () => {
    const action=vi.fn();requestWorkspaceChange(action);expect(action).toHaveBeenCalledOnce();
    expect(compactDecimalDisplay("1234567890.1234")).toBe("1234567890.1234");
    expect(compactDecimalDisplay("12.3400")).toBe("12.34");
    expect(compactDecimalDisplay("0.0001")).toBe("0.0001");
    expect(compactDecimalDisplay("0.0000")).toBe("0");
  });
});
