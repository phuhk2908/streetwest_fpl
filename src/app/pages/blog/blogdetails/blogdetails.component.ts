import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth/auth.service';
import { BlogService } from 'src/app/core/services/blog.service';
import { Blog } from 'src/app/interface/blog';
import moment from 'moment';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { CommentI } from 'src/app/interface/comment';
import { Subscription } from 'rxjs';
@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-blogdetails',
  templateUrl: './blogdetails.component.html',
  styleUrls: ['./blogdetails.component.scss'],
})
export class BlogdetailsComponent implements OnInit {
  frmCmt!: FormGroup;
  date: string = '';
  blog: Blog = <Blog>{};
  allComment: CommentI[] = [];
  id: string = this.route.snapshot.params['id'];
  page: number = 0;
  totalRecords: number = 0;
  rows: number = 5;
  private subscription = new Subscription();
  constructor(private blogService: BlogService, private route: ActivatedRoute, public authService: AuthService) {
    window.scrollTo(0, 0);
  }
  ngOnInit() {
    this.fetchData();
    this.initFrmCmt();
  }
  initFrmCmt() {
    this.frmCmt = new FormGroup({
      name: new FormControl(),
      content: new FormControl('', Validators.required),
    });
  }
  async handlePostCmt() {
    const user = await this.authService.getCurrentUser();
    if (!user || this.frmCmt.invalid) {
      return;
    }
    const data: CommentI = {
      name: this.frmCmt.value.name || user.displayName || 'Khách hàng',
      userID: user.uid,
      blogID: this.id,
      content: this.frmCmt.value.content as string,
      date: moment().unix().toString(),
      like: 0,
      dislike: 0,
      block: true
    };
    await this.blogService.postComment(data);
    this.frmCmt.reset();
    this.fetchData();
  }
  async fetchData() {
    this.blogService.getId(this.id).subscribe((res) => {
      this.blog = res;
      this.date = moment().format('DD/MM/YYYY');
    });
    (await this.blogService.getItems(this.id, this.page)).subscribe(res => {
      if (res.length > 0) {
        this.allComment = res[0];
        this.totalRecords = Math.ceil(res[1]);
        console.log(this.totalRecords);
      }
    })
  }
  onPageChange(event: any) {
    this.page = event.first;
    this.rows = event.rows;
    this.fetchData()
  }
  ngOnDestroy() {
    this.subscription.unsubscribe();
  }
}
