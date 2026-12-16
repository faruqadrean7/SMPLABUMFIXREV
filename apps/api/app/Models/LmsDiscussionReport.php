<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class LmsDiscussionReport extends Model
{
    use HasUuids;

    protected $fillable = ['discussion_id', 'reporter_user_id', 'reason', 'status'];
}
