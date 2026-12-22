import sys; import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
import kit; from kit import *
kit.reset(); world('#ff3f9b',.7)
box(0,2,-6,14,.4,14,mat('#ff1f86',.6),0)
o=text('な',0,0,0.05,2.5,mat('#ffffff',.28,coat=.6),.28,bev=.06); 
text('な',0,.35,0.05,2.5,mat('#2a1060',.6),.2,bev=.2)
o.rotation_euler=(math.pi/2,0,0)
area(-3,-5,5,3,3,520,'#fff4e0',target=(0,0,0)); area(4,-4,-1,3,3,120,'#ffd24a',target=(0,0,0)); area(0,-3,-4,4,2,60,'#a24bff',target=(0,0,0))
c=bpy.data.cameras.new('c'); q=bpy.data.objects.new('c',c); link(q); bpy.context.scene.camera=q; q.location=(0,-9,0); q.rotation_euler=(math.pi/2,0,0); c.lens=120
bpy.context.scene.render.resolution_x=bpy.context.scene.render.resolution_y=512; render(HERE+'icon.png',48,view='Standard',look='None',exposure=-.1)
