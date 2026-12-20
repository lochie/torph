import { Component, signal } from "@angular/core";
import type { TextMorphOptions } from "torph";
import { TorphTextDirective } from "torph/angular";
import { blur } from "torph/plugins/blur";

@Component({
  selector: "demo-app",
  standalone: true,
  imports: [TorphTextDirective],
  template: `
    <h1
      [torphText]="price()"
      [plugins]="plugins()"
      [locale]="locale()"
      [torphDisabled]="disabled()"
      [decimals]="2"
      [duration]="240"
      (torphStart)="starts = starts + 1"
      (torphComplete)="completes = completes + 1"
      (torphCancel)="cancels = cancels + 1"
    ></h1>
    <button (click)="price.set(price() + 1)">Next</button>
  `,
})
export class Demo {
  readonly locale = signal("en");
  readonly disabled = signal(false);
  readonly price = signal(1245);
  readonly plugins = signal<TextMorphOptions["plugins"]>([blur()]);
  starts = 0;
  cancels = 0;
  completes = 0;
}
