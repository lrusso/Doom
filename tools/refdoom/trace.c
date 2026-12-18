// refdoom trace hook (not part of linuxdoom-1.10).
// Called right after every G_Ticker(), before gametic++.
// If $DOOMTRACE is set, prints one line per tic to stdout:
//   T <gametic> <x> <y> <z> <angle(unsigned)> <momx> <momy> <health> <prndindex> <mobjsum>
// x..health come from players[consoleplayer].mo (health = mo->health);
// they and mobjsum are 0 when mo is NULL or gamestate != GS_LEVEL.
// mobjsum: over every thinker whose function is P_MobjThinker, in thinkercap order,
//   sum = sum*31 + (x ^ y ^ z ^ health ^ type ^ (state - states))   (uint32 wrap)

#include <stdio.h>
#include <stdlib.h>

#include "doomdef.h"
#include "doomstat.h"
#include "d_player.h"
#include "p_local.h"
#include "info.h"

extern int prndindex;
extern thinker_t thinkercap;

void D_TraceTic (void)
{
    static int enabled = -1;
    player_t*  p;
    mobj_t*    mo;
    thinker_t* th;
    unsigned   sum = 0;

    if (enabled < 0)
	enabled = getenv ("DOOMTRACE") != NULL;
    if (!enabled)
	return;

    p = &players[consoleplayer];
    mo = p->mo;

    if (mo == NULL || gamestate != GS_LEVEL)
    {
	printf ("T %d 0 0 0 0 0 0 0 %d 0\n", gametic, prndindex);
	return;
    }

    for (th = thinkercap.next ; th != &thinkercap ; th = th->next)
    {
	if (th->function.acp1 == (actionf_p1) P_MobjThinker)
	{
	    mobj_t* m = (mobj_t *) th;
	    unsigned v = (unsigned) (m->x ^ m->y ^ m->z ^ m->health
				     ^ (int) m->type ^ (int) (m->state - states));
	    sum = sum * 31u + v;
	}
    }

    printf ("T %d %d %d %d %u %d %d %d %d %u\n",
	    gametic, mo->x, mo->y, mo->z, (unsigned) mo->angle,
	    mo->momx, mo->momy, mo->health, prndindex, sum);
}
